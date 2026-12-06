// Sorceries, part 3: two-color white-blue, blue-black, black-red and red-green, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsWU = () => base([[0, '#0e1c44'], [0.55, '#3a6a9a'], [1, '#e8d8a8']], '#f0f8ff');
const defsUB = () => base([[0, '#04060e'], [0.55, '#1a2448'], [1, '#4a3a6a']], '#b8c8ff');
const defsBR = () => base([[0, '#060204'], [0.55, '#3a0a10'], [1, '#a8301a']], '#ffb090');
const defsRG = () => base([[0, '#1a0e08'], [0.5, '#6a3a14'], [1, '#c8b04a']], '#ffe0a0');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy, h, build: 0.95, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const ship = (x, y, s, a = 0, fill = SIL) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${fill}"/></g>`;
const demonB = (x, gy, h, arms) => { const b = biped({ x, ground: gy, h, build: 1.4, stance: 1.0, ...arms }); return { b, svg: fig(b) + path(horns(b, 1.3), SIL) }; };
const beast4 = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-20, 2], [-20, -8], [-6, -14], [8, -14], [16, -6], [14, 4], [-12, 6]]) + 'M12 -10L26 -12L30 -6L24 -2L14 -2Z' + 'M14 -12l-2 -6 5 4Z' + taper([[10, 2, 4.4], [16, 10, 3.2], [20, 14, 2.4]]) + taper([[4, 4, 4.4], [2, 12, 3.2], [0, 14, 2.4]]) + taper([[-12, 2, 5], [-20, 10, 3.4], [-24, 14, 2.4]]) + taper([[-6, 4, 5], [-6, 12, 3.4], [-4, 14, 2.4]]) + taper([[-18, -4, 3], [-30, -8, 1.4]]), SIL)}</g>`;

const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const seated = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy + h * 0.25, h, build: 0.95, robe: 1, ...arms }); const id = `st${x}${gy}`; const u = b.unit; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 4)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}${path(cowl(b, dir), SIL)}</g>${path(taper([[x, b.hipY, u * 0.8], [x + dir * u * 1.8, b.hipY + u * 0.2, u * 0.6], [x + dir * u * 2, gy, u * 0.5]]), SIL)}` }; };
const wisp = (x, y, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity=".7"><path d="M-4 20Q-8 6 -5 -4Q-4 -10 0 -12Q4 -10 5 -4Q8 6 4 20Q2 14 0 20Q-2 14 -4 20Z" fill="#c8d8ff" filter="url(#glow)"/><path d="M-4 20Q-8 6 -5 -4Q-4 -10 0 -12Q4 -10 5 -4Q8 6 4 20Q2 14 0 20Q-2 14 -4 20Z" fill="#e8f0ff"/><circle cx="0" cy="-14" r="3.4" fill="#e8f0ff"/><path d="M-5 -2L-10 6M5 -2L10 6" stroke="#e8f0ff" stroke-width="1.4"/></g>`;
const wreck = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-22 0Q-16 10 2 10Q18 8 24 -2L14 2L10 -4L4 2L-4 -2L-10 2Z" fill="${SIL}" stroke="#6a8aa8" stroke-width=".6"/><path d="M-4 0L-10 -26M8 0L14 -18" stroke="${SIL}" stroke-width="1.8"/><path d="M-10 -26L-2 -18L-8 -14ZM14 -18L20 -12L14 -10Z" fill="#3a3a48"/></g>`;
const skelKnight = (x, gy, h, flip = 1) => { const b = biped({ x: 0, ground: 0, h, build: 1.0, stance: 1.2, armL: [-0.6, 0.8, -0.8, 1.6], armR: [0.8, -0.6, 1.4, -1.6] }); const u = b.unit, [hx, hy] = b.head; return `<g transform="translate(${x} ${gy}) scale(${flip} 1)">${fig(b)}${path(helmOf(b), SIL)}${path(`M${r1(b.hands.L[0] - 5)} ${r1(b.hands.L[1] - 7)}h10v10q0 7 -5 10q-5 -3 -5 -10Z`, '#3a1a14', `stroke="${SIL}" stroke-width=".8"`)}${path(blade(b.hands.R[0], b.hands.R[1], -80, u * 3, u * 0.35), SIL)}${stroke(`M${r1(hx - u * 0.5)} ${r1(b.shoulderY + u * 0.8)}q${r1(u * 0.5)} ${r1(u * 0.4)} ${r1(u)} 0M${r1(hx - u * 0.5)} ${r1(b.shoulderY + u * 1.4)}q${r1(u * 0.5)} ${r1(u * 0.4)} ${r1(u)} 0M${r1(hx)} ${r1(b.shoulderY)}v${r1(u * 2.4)}`, 0.8, '#ffb070')}${sockets(hx, hy + u * 0.1, u * 0.12, '#ff4a1a')}</g>`; };
const horseR = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + taper([[12, 2, 4], [20, 10, 3], [28, 8, 2.4]]) + taper([[8, 2, 4], [10, 12, 3], [14, 18, 2.4]]) + taper([[-16, 0, 5], [-24, 8, 3.4], [-34, 10, 2.4]]) + taper([[-12, 2, 5], [-14, 12, 3.4], [-12, 18, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2]]), SIL)}</g>`;

const monkBent = (x, gy) => solid(smooth([[x - 16, gy], [x - 12, gy - 24], [x - 6, gy - 42], [x + 6, gy - 50], [x + 18, gy - 50], [x + 22, gy - 44], [x + 12, gy - 38], [x + 6, gy - 22], [x + 6, gy]]) + smooth([[x + 14, gy - 60], [x + 24, gy - 62], [x + 30, gy - 54], [x + 26, gy - 46], [x + 16, gy - 46], [x + 10, gy - 52]]) + taper([[x + 16, gy - 44, 3.4], [x + 26, gy - 38, 2.6], [x + 34, gy - 32, 2]]), SIL);
const boarS = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-24, 2], [-24, -8], [-14, -16], [0, -18], [12, -16], [20, -10], [20, 2], [-16, 6]]) + 'M16 -12L28 -10L36 -6L38 0L30 2L18 2Z' + 'M18 -14l-2 -6 5 3Z' + 'M-16 -14l2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -5 3 5Z' + taper([[14, 2, 4.4], [14, 10, 3.2], [16, 16, 2.4]]) + taper([[8, 3, 4.4], [6, 10, 3.2], [6, 16, 2.4]]) + taper([[-14, 2, 5], [-18, 10, 3.4], [-20, 16, 2.4]]) + taper([[-8, 4, 5], [-8, 10, 3.4], [-8, 16, 2.4]]) + taper([[-22, -2, 1.6], [-28, 0, 1]]), SIL)}<path d="M30 0q8 -2 6 -12q4 10 -4 14Z" fill="#f0e8d0" stroke="${SIL}" stroke-width=".4"/><circle cx="36" cy="-2" r=".9" fill="#3a2a1a"/></g>`;
const wolfG = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-26, 0], [-22, -10], [-6, -12], [8, -10], [16, -4], [10, 6], [-10, 6], [-22, 4]]) + taper([[10, -8, 9], [20, -14, 6]]) + 'M16 -18L24 -20L32 -16L38 -14L32 -10L38 -8L28 -6L18 -10ZM18 -18l2 -7 4 6Z' + taper([[10, 2, 5], [18, 6, 3.6], [24, 2, 2.6], [30, 0, 2]]) + taper([[6, 4, 5], [10, 12, 3.6], [6, 18, 2.6], [10, 20, 2]]) + taper([[-20, 2, 6], [-26, 10, 4], [-22, 16, 2.8], [-26, 20, 2]]) + taper([[-16, 4, 6], [-24, 8, 4], [-34, 6, 2.6], [-40, 8, 2]]) + smooth([[-24, -4], [-36, -10], [-50, -6], [-40, -1], [-26, 2]]), SIL)}${path(flames(rng(x * 7), 8, -16, 22, -8, 8, 20, 3, 5), 'url(#fire)')}${circ(30, -14, 0.9, '#ffe04a')}</g>`;
const horseRide = (x, y, s, seed) => { const b = biped({ x: 0, ground: 0, h: 30, build: 0.95, armL: [-0.4, 0.8, -0.6, 1.4], armR: [0.6, -1.0, 1.0, -2.2] }); const u = b.unit, legs = taper([[0, b.hipY, u * 0.7], [u * 0.9, b.hipY + u * 1.3, u * 0.55], [u * 0.4, b.hipY + u * 2.6, u * 0.45]]); return `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-22, 0], [-20, -12], [-2, -14], [14, -12], [20, -4], [14, 4], [-14, 4]]) + taper([[14, -10, 8], [22, -20, 6], [26, -26, 5]]) + 'M24 -30L38 -26L40 -22L28 -20L24 -24Z' + taper([[14, 2, 4.4], [22, 10, 3.2], [30, 8, 2.4]]) + taper([[8, 2, 4.4], [10, 12, 3.2], [14, 20, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.6], [-36, 10, 2.4]]) + taper([[-12, 2, 5], [-14, 12, 3.6], [-12, 20, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2]]), SIL)}<g transform="translate(-2 ${r1(-12 - b.hipY)})"><clipPath id="rc${seed}"><rect x="-40" y="-60" width="80" height="${r1(b.hipY + 60)}"/></clipPath><g clip-path="url(#rc${seed})">${fig(b)}</g>${path(legs, SIL)}${path(skullD(b.head[0], b.head[1] - 1, 0.6), '#e0d0b8')}${sockets(b.head[0], b.head[1] - 1, 0.6, '#ff4a1a')}${stroke(`M${r1(b.head[0] - 2)} ${r1(b.shoulderY + 3)}q2 1 4 0M${r1(b.head[0] - 2)} ${r1(b.shoulderY + 6)}q2 1 4 0M${r1(b.head[0] - 2)} ${r1(b.shoulderY + 9)}q2 1 4 0`, 0.7, '#ffb070')}${path(blade(b.hands.R[0], b.hands.R[1], -76, 16, 1.4), SIL)}</g>${path(flames(rng(seed), 6, 10, 26, -16, 8, 16, 2, 4) + flames(rng(seed + 1), 3, -36, -26, -2, 6, 12, 2, 3), 'url(#fire)')}</g>`; };

const cavHorse = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + 'M24 -32l1 -5 3 4Z' + taper([[12, 2, 4], [22, 8, 3], [28, 6, 2.4]]) + taper([[8, 2, 4], [14, 12, 3], [22, 14, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.4], [-32, 12, 2.4]]) + taper([[-12, 2, 5], [-16, 12, 3.4], [-22, 16, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2], [-34, 6, 1]]) + taper([[0, -14, 5], [0, -26, 4.4], [-2, -30, 3.6]]) + taper([[0, -24, 2.2], [8, -30, 1.6], [12, -40, 1.2]]), SIL)}${path(skullD(-2, -36, 0.75), '#e0d0b8')}${sockets(-2, -36, 0.75, '#ff4a1a')}${stroke('M-4 -24q2 1 4 0M-4 -21q2 1 4 0M-4 -18q2 1 4 0', 0.6, '#ffb070')}${stroke('M12 -40l2 -10', 1.2, '#c8c8d0')}</g>`;
const maneFire = (x, y, s, seed) => `<g transform="translate(${x} ${y}) scale(${s})">${path(flames(rng(seed), 5, 12, 24, -14, 6, 14, 2, 4), 'url(#fire)', 'transform="rotate(-40 18 -22)"')}${path(flames(rng(seed + 1), 3, -36, -28, -2, 6, 12, 2, 3), 'url(#fire)')}${path(flames(rng(seed + 2), 3, -8, 4, -36, 5, 10, 2, 3), 'url(#fire)')}</g>`;
const wolfP = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
const wolfFire = (x, y, s, seed) => `<g transform="translate(${x} ${y}) scale(${s})">${path(flames(rng(seed), 8, -18, 18, -9, 8, 20, 3, 5), 'url(#fire)')}${circ(31, -16, 1, '#ffe04a')}</g>`;

/* ------------------------------------------------------------------ white-blue */

/** WU sorcery 2: a hooded scribe-monk bent low over a lectern in a white tower room, a glowing quill on the page writing bright lines of law-script by itself. */
export function swu2() {
  const R = rng(86002);
  return svg(defsWU(), [
    rect('url(#sky)'), path('M-6 0H206V126H-6Z', '#2a3a5a'), path('M20 0V126M180 0V126', 'none', 'stroke="#1a2a44" stroke-width="6"'), stroke('M20 30h160M20 70h160', 0.6, '#3a4a6a'),
    path('M140 20a20 20 0 0 1 40 0V70H140Z', '#e8d8a8', 'opacity=".9"'), stroke('M160 0V70M140 40h40', 1.4, '#2a3a5a'), beam(160, 50, 110, 112, 6, 30, '#fff8e0', 0.3),
    ground(126, '#3a4a5a'), path('M104 126V104h8v22ZM88 104h40l-4 -6H92Z', '#4a3a2a', `stroke="${SIL}" stroke-width=".8"`), path('M90 98Q100 92 108 96Q116 92 126 98L124 100Q116 96 108 99Q100 96 92 100Z', '#f8f4e8'),
    g('filter="url(#rim)"', [monkBent(66, 126)]),
    stroke('M94 96h10M110 95h8M94 98h8', 1.6, '#6ab0ff', 'filter="url(#glow)"'), stroke('M94 96h10M110 95h8M94 98h8', 0.6, '#ffffff'),
    `<g transform="translate(122 86) rotate(30)">${path('M0 -12Q5 -2 0 12Q-5 -2 0 -12Z', '#ffffff', 'filter="url(#glow)"')}${path('M0 -12Q5 -2 0 12Q-5 -2 0 -12Z', '#ffffff')}</g>`, stroke('M118 96l-6 0', 1.4, '#e8f4ff', 'filter="url(#glow)"'), pool('q', 118, 96, 12, '#e8f4ff', 0.8),
    sparkles(R, 12, 80, 50, 150, 110, '#ffffff', 2),
  ]);
}

/** WU sorcery 3: three robed judges seated at a long stone table in different poses, one raising a hand, as a great glowing rune of law hangs above and casts its light on them. */
export function swu3() {
  const R = rng(86003);
  const js = [seated(58, 112, 48, { armL: [-0.3, 1.0, -0.6, 1.8], armR: [0.6, 0.8, 1.2, 1.2] }, 1), seated(100, 112, 50, { armL: [-0.6, -0.8, -0.8, -2.2], armR: [0.3, 1.0, 0.6, 1.8] }, 1), seated(142, 112, 48, { armL: [-0.6, 0.8, -1.2, 1.2], armR: [0.3, 1.0, 0.6, 1.8] }, -1)];
  return svg(defsWU(), [
    rect('url(#sky)'), ground(126, '#3a4a5a'),
    glyph(100, 26, 20, '#e8f4ff', 10), pool('g', 100, 26, 30, '#e8f4ff', 0.6), path('M90 26h20M100 16v20M93 19l14 14M107 19l-14 14', 'none', 'stroke="#ffffff" stroke-width="1.2"'), beam(100, 36, 100, 112, 10, 80, '#e8f4ff', 0.2),
    g('filter="url(#rim)"', js.map((j) => j.svg)),
    path('M24 126V108h152v18ZM20 108h160v-6H20Z', '#8a8aa0', `stroke="${SIL}" stroke-width="1"`), path('M60 102h10v-2h-10ZM130 102h10v-2h-10Z', '#e8e0c0'),
    sparkles(R, 14, 40, 10, 160, 100, '#ffffff', 2),
  ]);
}

/** WU sorcery 4: a white-sailed sky ship launching from a cliff harbor, lifting off on wind and light. */
export function swu4() {
  const R = rng(86004);
  const sky = `<g transform="translate(110 56) rotate(-8)"><path d="M-40 0Q-30 14 0 14Q30 14 40 -2L44 -10L36 -4Z" fill="${SIL}"/><path d="M-10 0V-40M14 0V-30" stroke="${SIL}" stroke-width="2"/><path d="M-26 -36Q-10 -30 4 -36V-8Q-10 -4 -26 -8ZM2 -28Q14 -22 28 -28V-6Q14 -2 2 -6Z" fill="#f8f4e8" stroke="${SIL}" stroke-width=".8"/>${path(spreadWing(-30, 6, 20, 10, -1, 4) + spreadWing(30, 6, 20, 10, 1, 4), '#e8f4ff', 'opacity=".9"')}</g>`;
  return svg(defsWU(), [
    rect('url(#sky)'), path(cloud(30, 100, 30) + cloud(170, 96, 30), '#e8f0f8', 'opacity=".6"'),
    path('M-6 110H70L76 146H-6Z', '#3a4a5a'), path('M10 110V90h8v-8h6v8h10v20Z', '#5a6a7a'), path('M70 120H206V146H70Z', '#2a5a8a'),
    `<g filter="url(#rim)">${sky}</g>`, beam(110, 72, 110, 120, 10, 24, '#e8f4ff', 0.25),
    stroke('M40 70q20 -6 30 4M150 40q20 -8 34 2M60 40q14 -6 24 2', 1, '#ffffff', 'opacity=".7"'),
    sparkles(R, 14, 60, 20, 170, 110, '#ffffff', 2),
  ]);
}

/** WU sorcery 5: a city of white towers surging up out of the sea at dawn, great sheets of water pouring off its walls and foam crashing around its base. */
export function swu5() {
  const R = rng(86005);
  const cityD = 'M40 110V70h10v-10h6v10h10V50l6 -10 6 10v60ZM86 110V40l8 -14 8 14v70ZM110 110V60h12V48l6 -6 6 6v12h10v50ZM146 110V76h8v-6h8v6h8V110Z';
  return svg([...defsWU(), lin('fall', [[0, '#ffffff', 0.9], [1, '#6ab0ff', 0.6]], 0, 1)], [
    rect('url(#sky)'), circ(100, 104, 30, '#fff4c0', 'filter="url(#glow)"'), rays(100, 104, 30, 110, 20, '#fff4c0', 0.8, 0.4),
    path(cityD, '#e8e8f0', `stroke="${SIL}" stroke-width="1"`), path('M52 84h4v6h-4ZM92 60h4v6h-4ZM124 72h4v6h-4Z', '#6ab0ff'),
    ...[[44, 66, 12], [66, 50, 8], [88, 40, 12], [112, 60, 10], [134, 60, 8], [148, 76, 20]].map(([x, y, w]) => path(`M${x} ${y}h${w}l2 ${110 - y}h${-w - 4}Z`, 'url(#fall)')).join(''),
    path('M-6 106H206V146H-6Z', '#2a5a8a'), path(cloud(40, 108, 14) + cloud(80, 110, 16) + cloud(120, 108, 16) + cloud(160, 110, 14), '#ffffff', 'opacity=".85"'),
    specks(R, 40, 30, 50, 170, 116, '#ffffff', 0.4, 1.2), sparkles(R, 12, 30, 10, 170, 90, '#ffffff', 2),
  ]);
}

/** WU sorcery 6: a fleet of white-sailed airships sailing through the clouds over a kingdom, banners streaming. */
export function swu6() {
  const R = rng(86006);
  const air = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 0Q-22 10 0 10Q22 10 30 -2L34 -8L26 -2Z" fill="${SIL}"/><path d="M-6 0V-30M10 0V-22" stroke="${SIL}" stroke-width="1.6"/><path d="M-20 -28Q-6 -24 6 -28V-6Q-6 -2 -20 -6ZM6 -20Q16 -16 26 -20V-4Q16 0 6 -4Z" fill="#f8f4e8" stroke="${SIL}" stroke-width=".6"/><path d="M-6 -30l10 2-10 2Z" fill="#6ab0ff"/></g>`;
  return svg(defsWU(), [
    rect('url(#sky)'), path(cloud(40, 70, 40) + cloud(160, 60, 50) + cloud(100, 90, 40), '#e8f0f8', 'opacity=".75"'),
    ground(124, '#4a6a4a'), path('M60 124V108h8v-6h6v6h10v-10l5 -6 5 6v16h12v-8h8v8h10V124Z', '#3a4a5a'),
    `<g filter="url(#rim)">${air(60, 40, 1.1)}${air(140, 30, 0.9)}${air(110, 60, 0.7)}${air(30, 66, 0.6)}</g>`,
    sparkles(R, 14, 0, 10, 200, 100, '#ffffff', 2),
  ]);
}

/** WU sorcery 7: a colossal stone sphinx lying on a cliff edge in warm golden light, seen side-on: a lion body with haunch and hind leg, two forepaws stretched out, and a calm human face in profile under a striped pharaoh headdress. */
export function swu7() {
  const R = rng(86007);
  const lion = smooth([[22, 100], [20, 86], [30, 72], [48, 66], [76, 68], [104, 66], [118, 70], [124, 84], [122, 100]]);
  const haunch = smooth([[22, 100], [24, 80], [40, 74], [56, 82], [58, 100]]) + 'M24 100h40v4H22Z';
  const tail = taper([[22, 96, 3], [10, 98, 2.4], [6, 88, 1.6], [12, 84, 1]]);
  const paws = taper([[106, 88, 9], [140, 94, 8], [168, 96, 7]]) + 'M164 89q10 0 12 8l-12 2Z';
  const chest = smooth([[100, 100], [104, 72], [116, 58], [130, 60], [134, 78], [126, 100]]);
  const nemes = 'M112 62L108 28Q122 14 140 20L146 30L144 44L140 56L150 78L134 70L130 50Z';
  const face = 'M140 22L144 28L146 34L152 38L148 40L148 44L152 46L146 50L144 54L138 56L134 50L136 30Z';
  return svg([...defsWU(), lin('gold', [[0, '#f8e8b8'], [1, '#c8a060']], 0, 1)], [
    rect('url(#sky)'), circ(40, 30, 30, '#fff4c8', 'filter="url(#glow)" opacity=".8"'), rays(40, 30, 20, 120, 18, '#fff4c8', 0.8, 0.35),
    path('M-6 100H182L190 146H-6Z', '#4a4a50'), path('M182 100L190 146H206V100Z', '#2a2a34'), path('M182 100L186 114L182 126L190 146', 'none', `stroke="${SIL}" stroke-width="1.4"`),
    g('filter="url(#rim)"', [path(tail + lion + haunch, '#8a7a5a', `stroke="${SIL}" stroke-width="1"`), path(paws, '#9a8a68', `stroke="${SIL}" stroke-width="1"`), path(chest, '#8a7a5a', `stroke="${SIL}" stroke-width="1"`), path(nemes, '#4a5a8a', `stroke="${SIL}" stroke-width="1"`), path(face, 'url(#gold)', `stroke="${SIL}" stroke-width="1"`)]),
    stroke('M114 32L112 60M120 26L118 62M128 22L126 50M136 52L140 70M140 58L146 74', 1.6, '#e8c870'), stroke('M140 32q3 -1 5 0M143 47h4', 1, '#5a4a2a'), circ(142, 34, 1.4, '#3a2a1a'),
    stroke('M40 86q10 -6 20 -2M70 80q16 -4 30 -2', 1, '#6a5a3a'),
    beam(150, 40, 174, 146, 4, 60, '#fff4c8', 0.18), troop(R, 0, 120, 140, 8, '#2a2a34'),
    sparkles(R, 20, 0, 50, 200, 140, '#fff8e0', 2),
  ]);
}

/** WU sorcery 8+: a vast cage of law glyphs closing around the whole world, the globe caught glowing within it. */
export function swu8() {
  const R = rng(86008);
  return svg(defsWU(), [
    rect('url(#sky)'), circ(100, 70, 40, '#2a5a8a'), path('M70 50q10 10 30 6q16 -2 20 10M66 80q16 4 26 14M120 86q10 -4 16 4', 'none', 'stroke="#6ac86a" stroke-width="3"'), circ(100, 70, 40, 'none', 'stroke="#e8f4ff" stroke-width="1.2"'),
    ...[0, 30, 60, 90, 120, 150].map((a) => `<ellipse cx="100" cy="70" rx="56" ry="20" fill="none" stroke="#e8f4ff" stroke-width="1" transform="rotate(${a} 100 70)" opacity=".8"/>`).join(''),
    glyph(100, 70, 60, '#fff8e0', 16), pool('w', 100, 70, 60, '#e8f4ff', 0.3),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return path(sparkle(100 + Math.cos(a) * 60, 70 + Math.sin(a) * 60, 3), '#ffffff'); }).join(''),
    specks(R, 60, 0, 0, 200, 140, '#ffffff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ blue-black */

/** UB sorcery 1: a black feathered quill writing a dark contract by candlelight, its lines of script glowing bright violet as they dry. */
export function sub1() {
  const R = rng(87001);
  const quill = 'M0 0L2 -6L6 -30Q10 -46 22 -56Q18 -40 14 -30Q20 -36 26 -40Q20 -28 12 -22L4 -4Z';
  return svg(defsUB(), [
    rect('url(#sky)'), ground(110, '#1a1020'), path('M40 110L60 70H150L170 110Z', '#e8dcc0', `stroke="${SIL}" stroke-width="1"`),
    stroke('M70 80c4 -3 8 3 12 0s8 3 12 0s8 3 12 0s8 3 12 0M66 88c4 -3 8 3 12 0s8 3 12 0s8 3 12 0s8 3 12 0s8 3 12 0M62 96c4 -3 8 3 12 0s8 3 12 0s8 3 12 0', 2.4, '#a86aff', 'filter="url(#glow)"'),
    stroke('M70 80c4 -3 8 3 12 0s8 3 12 0s8 3 12 0s8 3 12 0M66 88c4 -3 8 3 12 0s8 3 12 0s8 3 12 0s8 3 12 0s8 3 12 0M62 96c4 -3 8 3 12 0s8 3 12 0s8 3 12 0', 0.8, '#f0e0ff'),
    `<g transform="translate(118 96)">${path(quill, '#1a1020', 'stroke="#c8b0ff" stroke-width=".8"')}${stroke('M2 -6L18 -48M8 -20l6 -4M10 -28l6 -6M12 -36l6 -6', 0.5, '#c8b0ff')}${circ(0, 0, 1.6, '#a86aff')}</g>`,
    path('M164 110V84h6v26Z', '#e8e0d0'), pool('c', 167, 78, 14, '#ffd060', 0.8), path('M167 84c-2 -3 -1 -6 0 -8c1 2 2 5 0 8Z', '#ffd060'),
    specks(R, 20, 0, 0, 200, 100, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB sorcery 2: a hooded spy crouched low on a moonlit rooftop, reading a stolen letter by the glow of a violet rune. */
export function sub2() {
  const R = rng(87002);
  const s = kneelR(104, 92, 46, -1, { armL: [0.6, 0.6, 1.4, 0.4], armR: [0.6, 0.8, 1.4, 0.6] });
  const hood = smooth([[s.b.head[0] - 8, s.b.head[1] + 8], [s.b.head[0] - 9, s.b.head[1] - 4], [s.b.head[0] - 2, s.b.head[1] - 12, 0], [s.b.head[0] + 7, s.b.head[1] - 6], [s.b.head[0] + 6, s.b.head[1] + 6]]);
  const [lx, ly] = s.b.hands.R;
  return svg(defsUB(), [
    rect('url(#sky)'), moon(160, 30, 16, '#c8d0ff', 3),
    path('M-6 146V92H130L150 110V146Z', '#1a1428'), path('M-6 92H130', 'none', 'stroke="#3a3048" stroke-width="2"'), path('M20 92V76h12v16ZM24 72h4v4h-4Z', '#1a1428'),
    g('filter="url(#rim)"', [`<g transform="rotate(14 104 92)">${s.svg}${path(hood + `M${r1(s.b.head[0] - 8)} ${r1(s.b.shoulderY)}L${r1(s.b.head[0] - 16)} 92H${r1(s.b.head[0] + 2)}Z`, SIL)}</g>`]),
    path(`M${r1(lx + 2)} ${r1(ly - 2)}h10v8h-10Z`, '#e8dcc0', `transform="rotate(14 104 92)"`), glyph(lx + 10, ly - 12, 4, '#a86aff', 5), pool('r', lx + 8, ly - 6, 14, '#a86aff', 0.7),
    path('M140 146V110h20v36ZM170 146V100h24v46Z', '#0e0a18'), path('M146 116h4v4h-4ZM176 108h4v4h-4Z', '#ffd890', 'opacity=".6"'),
    specks(R, 30, 0, 0, 200, 90, '#c8d0ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB sorcery 3: a sorcerer drawing the memories out of a kneeling, bound captive's head as a pale flowing ribbon of mist and pouring them into a dark scrying pool. */
export function sub3() {
  const R = rng(87003);
  const s = robed(56, 126, 66, { armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.2, 2.0, 0.0] });
  const c = kneelR(150, 126, 54, -1, { armL: [0.4, 1.0, 0.0, 1.8], armR: [-0.4, 1.0, 0.0, 1.8] });
  const [hx, hy] = s.b.hands.R, [cx, cy] = c.b.head;
  const mist = `M${r1(cx)} ${r1(cy - 4)}C130 30 110 40 ${r1(hx + 8)} ${r1(hy)}C110 80 104 100 100 118`;
  return svg(defsUB(), [
    rect('url(#sky)'), ground(126, '#0e1020'), `<ellipse cx="100" cy="122" rx="24" ry="5" fill="#04040a" stroke="#6a4aa8" stroke-width="1.2"/>`, pool('p', 100, 120, 24, '#6a4aa8', 0.6),
    g('filter="url(#rim)"', [s.svg, c.svg]), stroke(`M${r1(c.b.hands.L[0] - 3)} ${r1(c.b.hands.L[1])}h6`, 1.4, '#c8c8d0'),
    stroke(mist, 7, '#d8e0ff', 'opacity=".35" filter="url(#glow)"'), stroke(mist, 2.4, '#e8f0ff', 'opacity=".85"'),
    vortex(cx, cy, 10, '#d8e0ff', 4, 0.8),
    specks(R, 20, 0, 0, 200, 120, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB sorcery 4: a drowned stone cathedral on a sandy, weed-strewn sea floor, the robed ghosts of its congregation drifting up past it among rising bubbles. */
export function sub4() {
  const R = rng(87004);
  return svg([...defsUB(), lin('sea', [[0, '#1a3a5a'], [1, '#04060e']], 0, 1)], [
    rect('url(#sea)'), path('M-6 124Q100 116 206 124V146H-6Z', '#3a3a30'),
    path('M50 126V70L70 50V30L80 20L90 30V50L100 40L110 50V30L120 20L130 30V50L150 70V126Z', '#2a3040', `stroke="${SIL}" stroke-width="1"`), path('M90 126V100a10 10 0 0 1 20 0V126Z', '#06080e'),
    `<circle cx="100" cy="72" r="10" fill="none" stroke="#6a8aa8" stroke-width="1.4"/>`, stroke('M100 62v20M90 72h20M93 65l14 14M107 65l-14 14', 0.8, '#6a8aa8'), path('M60 90h8v14h-8ZM132 90h8v14h-8Z', '#06080e'),
    stroke('M20 124q2 -12 -2 -20M30 124q-2 -10 2 -16M160 124q2 -14 -2 -22M176 124q-2 -10 2 -14M56 126q-2 -8 2 -14', 1.4, '#2a6a4a'),
    wisp(66, 40, 1.1, -6), wisp(136, 30, 1.2, 8), wisp(100, 12, 0.9, 0), wisp(34, 70, 0.9, -10), wisp(166, 62, 0.9, 10),
    ...Array.from({ length: 16 }, () => { const x = between(R, 10, 190), y = between(R, 10, 120); return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(between(R, 0.8, 2))}" fill="none" stroke="#c8e8ff" stroke-width=".5"/>`; }).join(''),
    beam(140, -10, 100, 126, 4, 30, '#6a8aa8', 0.15),
  ]);
}

/** UB sorcery 5: a shadow kraken rising from a churning black sea, its rounded head half sunk in foam and its great eye glowing, tapering tentacles coiled tightly round a lighthouse and dragging it under. */
export function sub5() {
  const R = rng(87005);
  const tx = 126;
  const coil = (y) => `M${tx - 16} ${y + 6}Q${tx} ${y - 8} ${tx + 16} ${y}`;
  const tent = (pts, w) => taper(pts.map(([x, y], i) => [x, y, w * (1 - (i / pts.length) * 0.85)]));
  const head = smooth([[14, 118], [16, 92], [32, 76], [54, 74], [70, 86], [76, 110], [74, 118]]);
  return svg(defsUB(), [
    rect('url(#sky)'), moon(172, 24, 12, '#c8d0ff', 3), ground(112, '#04060e'),
    `<g transform="rotate(12 126 112)">${path('M116 112V44H136V112ZM112 44h28v-6H112ZM118 38V28h16v10Z', '#5a5a6a', `stroke="${SIL}" stroke-width="1"`)}${pool('lt', 126, 32, 22, '#ffd890', 0.9)}${stroke(coil(100) + coil(84) + coil(66), 6, SIL)}${stroke(coil(100) + coil(84) + coil(66), 0.8, '#a86aff', 'opacity=".7"')}</g>`,
    g('filter="url(#rim)"', [solid(head + tent([[70, 108], [92, 104], [108, 104]], 9) + tent([[72, 100], [90, 86], [108, 88]], 8) + tent([[66, 90], [82, 70], [104, 70], [114, 60], [108, 52]], 7) + tent([[22, 108], [8, 90], [14, 74], [24, 70]], 6), SIL)]),
    `<ellipse cx="44" cy="94" rx="7" ry="5" fill="#a86aff" filter="url(#glow)"/>`, `<ellipse cx="44" cy="94" rx="5" ry="3.4" fill="#e8d0ff"/>`, `<ellipse cx="44" cy="94" rx="1.4" ry="3" fill="#1a0a24"/>`,
    path('M-6 112Q20 104 40 112Q60 120 80 112Q100 104 120 112Q140 120 160 112Q180 104 206 112V146H-6Z', '#06080e'),
    path(cloud(14, 112, 12) + cloud(44, 114, 14) + cloud(76, 112, 12) + cloud(112, 112, 12) + cloud(140, 114, 10), '#e8f0f8', 'opacity=".85"'),
    specks(R, 30, 50, 60, 190, 112, '#e8f4ff', 0.3, 1),
  ]);
}

/** UB sorcery 6: a ruined city of the dead rising out of a black sea, skull-faced crooked spires, ragged water spilling and splashing off their broken tops and ledges, violet light blazing in empty windows, the sea surging at their base. */
export function sub6() {
  const R = rng(87006);
  const cityD = 'M20 112V60h12v-10l6 4V40l6 -10l4 8l2 -4v78ZM78 112V32l6 -16l8 10l4 -8v94ZM104 112V50h14V36l6 -6 6 6v6l-4 4v6h14v62ZM150 112V66h10l4 -6l4 6h10V112Z';
  const spill = (x, y, d) => { const R2 = rng(x * 17 + y); let s = ''; for (let i = 0; i < 4; i++) { const dx = d * (2 + i * 2.4), yy = y + 4 + i * 2; s += `M${r1(x + dx)} ${r1(yy)}q${d * 2} ${r1(6 + between(R2, 0, 8))} ${d * 1} ${r1(16 + between(R2, 0, 20))}`; } return stroke(s, 1.6, '#a8c0e8', 'opacity=".85"') + Array.from({ length: 6 }, () => circ(x + d * between(R2, 2, 14), y + between(R2, 10, 46), between(R2, 0.6, 1.4), '#e8f0ff')).join(''); };
  return svg(defsUB(), [
    rect('url(#sky)'), moon(172, 20, 9, '#c8b0ff', 2),
    path(cityD, '#1a1428', `stroke="${SIL}" stroke-width="1"`),
    `<g transform="translate(124 66) scale(.9)">${path(skullD(0, 0, 1.4), '#2a2238', `stroke="${SIL}" stroke-width=".6"`)}${sockets(0, 0, 1.4, '#c88aff')}</g>`, `<g transform="translate(88 50) scale(.8)">${path(skullD(0, 0, 1.4), '#2a2238', `stroke="${SIL}" stroke-width=".6"`)}${sockets(0, 0, 1.4, '#c88aff')}</g>`,
    ...[[26, 70], [36, 80], [84, 66], [86, 84], [112, 60], [130, 88], [158, 78], [168, 90]].map(([x, y]) => path(`M${x} ${y}h4v6h-4Z`, '#c88aff', 'filter="url(#glow)"') + path(`M${x} ${y}h4v6h-4Z`, '#f0e0ff')).join(''),
    spill(32, 50, 1), spill(20, 60, -1), spill(92, 24, 1), spill(78, 32, -1), spill(130, 42, 1), spill(150, 66, -1), spill(178, 66, 1),
    path('M-6 112Q20 102 40 110Q60 118 80 108Q100 100 120 110Q140 118 160 108Q180 100 206 110V146H-6Z', '#04060e'),
    path(cloud(22, 110, 12) + cloud(84, 108, 14) + cloud(118, 110, 12) + cloud(164, 108, 12), '#c8d8f0', 'opacity=".85"'), stroke('M0 120q20 -6 40 0q20 6 40 0q20 -6 40 0q20 6 40 0q20 -6 40 0', 1.2, '#6a8aa8'),
    specks(R, 30, 0, 0, 200, 100, '#c8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB sorcery 7: a vast weathered stone skull rising as an island from the sea, broken ships with snapped masts wrecked on the rocks around it. */
export function sub7() {
  const R = rng(87007);
  const skull = 'M40 112Q38 40 100 34Q162 40 160 112L146 112L140 100H60L54 112Z';
  return svg(defsUB(), [
    rect('url(#sky)'), path(cloud(40, 20, 40) + cloud(160, 16, 40), '#14182a'),
    path(skull, '#4a4a58', `stroke="${SIL}" stroke-width="1.2"`), stroke('M62 50l8 10l-4 10M140 46l-6 12l6 8M100 38v8M70 92l10 -4M130 92l-10 -4', 1, '#2a2a38'), `<g fill="#04060e"><ellipse cx="78" cy="70" rx="14" ry="16"/><ellipse cx="122" cy="70" rx="14" ry="16"/><path d="M100 82l-6 12h12Z"/></g>`, stroke('M76 100v12M88 100v12M100 100v12M112 100v12M124 100v12', 2, '#04060e'),
    pool('e1', 78, 70, 10, '#a86aff', 0.7), pool('e2', 122, 70, 10, '#a86aff', 0.7),
    ground(112, '#04060e'), path('M0 116l20 -8l14 6l10 -4V146H0ZM150 114l16 -6l14 4l20 -6V146H150Z', '#2a2a34'),
    wreck(22, 108, 1, 20), wreck(176, 106, 1, -24), wreck(140, 124, 0.7, 50),
    path('M0 112q20 -6 40 0M160 112q20 -6 40 0', 'none', 'stroke="#6a8aa8" stroke-width="1"'),
    specks(R, 30, 0, 0, 200, 110, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB sorcery 8+: a towering black tide cresting over a wide, lit coastal city, half its buildings already swallowed under the dark water. */
export function sub8() {
  const R = rng(87008);
  const cityD = Array.from({ length: 11 }, (_, i) => { const x = i * 19 - 4, h = 24 + ((i * 7) % 5) * 8; return `M${x} 124V${124 - h}h${i % 3 ? 14 : 10}l${i % 3 ? 0 : 3} -6l3 6V124Z`; }).join('');
  const lights = Array.from({ length: 11 }, (_, i) => `M${i * 19 + 2} ${110 - ((i * 7) % 5) * 4}h3v3h-3Z`).join('');
  return svg([...defsUB(), lin('tide', [[0, '#3a2a5a'], [1, '#04040a']], 0, 1), `<clipPath id="half"><rect x="96" y="0" width="120" height="146"/></clipPath>`], [
    rect('url(#sky)'), moon(40, 22, 10, '#8a8aa8', 2), ground(124, '#0e0a18'),
    path(cityD, '#2a2438', `stroke="${SIL}" stroke-width=".8"`), path(lights, '#ffd890'),
    path('M90 146V70C96 30 140 10 176 20C204 30 206 54 192 60C196 46 182 36 168 42C154 48 156 66 168 72C140 78 132 100 136 146Z', 'url(#tide)'), stroke('M90 70C96 30 140 10 176 20C204 30 206 54 192 60C196 46 182 36 168 42', 1.8, '#a86aff'),
    path('M136 146V100Q170 90 206 96V146Z', '#14102a'), `<g clip-path="url(#half)" opacity=".4">${path(cityD, '#2a2438')}</g>`,
    path('M-6 128Q100 122 206 128V146H-6Z', '#14102a'), stroke('M-6 128Q100 122 206 128', 1, '#a86aff', 'opacity=".7"'),
    specks(R, 50, 90, 10, 206, 140, '#c8a8ff', 0.3, 1, 0.6),
  ]);
}

/* ------------------------------------------------------------------ black-red */

/** BR sorcery 1: a skull-tipped torch plunged deep into a bristling haystack, flames catching where it went in and climbing the straw. */
export function sbr1() {
  const R = rng(88001);
  const hay = 'M62 124Q66 90 100 82Q134 90 138 124Z';
  const straws = Array.from({ length: 30 }, (_, i) => { const a = Math.PI + (i / 29) * Math.PI, x = 100 + Math.cos(a) * 38, y = 124 + Math.sin(a) * 42; return `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * 5)} ${r1(Math.sin(a) * 5)}`; }).join('');
  return svg(defsBR(), [
    rect('url(#sky)'), ground(124, '#140606'),
    path(hay, '#a8843a', `stroke="${SIL}" stroke-width="1"`), stroke(straws, 1, '#c8a050'), stroke('M74 112l12 -8M96 100l12 6M106 116l12 -6M84 92l8 -4', 0.8, '#6a5a1a'),
    `<g transform="rotate(-36 120 96)">${stroke('M120 126V80', 3, '#3a2414')}${path(skullD(120, 76, 1), '#e0d0b8')}${sockets(120, 76, 1, '#3a0a0a')}</g>`,
    path(flames(R, 10, 96, 132, 100, 10, 28, 4, 8), 'url(#fire)'), pool('f', 114, 98, 28, '#ff8a2a', 0.7),
    specks(R, 30, 60, 30, 180, 120, '#ffb050', 0.3, 1),
  ]);
}

/** BR sorcery 2: a grinning imp perched on a goblet, juggling three balls of fire. */
export function sbr2() {
  const R = rng(88002);
  const imp = biped({ x: 100, ground: 92, h: 40, build: 0.8, stance: 0.8, armL: [-1.0, -0.6, -1.6, -1.4], armR: [1.0, -0.6, 1.6, -1.4] });
  const wl = membraneWing(96, imp.shoulderY + 2, 16, 12, -1), wr = membraneWing(104, imp.shoulderY + 2, 16, 12, 1);
  return svg(defsBR(), [
    rect('url(#sky)'), ground(124, '#140606'), path('M84 124h32v-4H84ZM96 120V108h8v12ZM80 92Q80 108 100 110Q120 108 120 92Z', '#c8a060', `stroke="${SIL}" stroke-width="1"`),
    g('filter="url(#rim)"', [path(wl.skin + wr.skin, SIL), fig(imp), path(horns(imp, 0.9) + taper([[106, 80, 1.6], [118, 86, 1], [122, 80, 0.6]]), SIL)]),
    ...[[76, 44], [100, 28], [124, 44]].map(([x, y]) => fireball(x, y, 5)).join(''), stroke('M76 44Q88 20 100 28Q112 20 124 44', 0.6, '#ffb050', 'stroke-dasharray="2 2"'),
    eye(97, imp.head[1] + 1, 0.8, '#ffe04a'), eye(103, imp.head[1] + 1, 0.8, '#ffe04a', -1),
    specks(R, 30, 50, 10, 150, 120, '#ffb050', 0.3, 1),
  ]);
}

/** BR sorcery 3: hooded cultists whirling in a wild dance around a roaring pyre that burns a solid, chained effigy. */
export function sbr3() {
  const R = rng(88003);
  const poses = [{ armL: [-1.2, -0.6, -2.0, -1.6], armR: [1.0, 0.2, 2.0, 0.6] }, { armL: [-0.4, -1.2, -0.2, -2.6], armR: [1.2, -0.4, 2.2, -1.2] }, { armL: [-1.2, 0.2, -2.2, 0.0], armR: [0.4, -1.2, 0.2, -2.6] }, { armL: [-1.0, -0.6, -2.0, -0.2], armR: [1.2, -0.8, 1.8, -2.0] }];
  const cult = [[36, 6], [66, -10], [134, 10], [164, -6]].map(([x, lean], i) => { const b = biped({ x, ground: 124, h: 44, build: 0.95, robe: 1, stance: 1.2, ...poses[i] }); return `<g transform="rotate(${lean} ${x} 124)">${fig(b)}${path(cowl(b, x < 100 ? 1 : -1), SIL)}</g>`; });
  return svg(defsBR(), [
    rect('url(#sky)'), ground(124, '#140606'),
    path('M84 124l10 -14h12l10 14Z', '#3a2414'), stroke('M100 110V56M88 70h24', 3, '#3a2414'),
    path(flames(R, 12, 80, 120, 114, 14, 40, 5, 9), 'url(#fire)'), pool('p', 100, 90, 50, '#ff8a2a', 0.6),
    g('filter="url(#rim)"', [path('M94 70h12l-1 22h-10ZM100 58a6 6 0 1 0 .01 0Z' + taper([[94, 72, 2.4], [88, 70, 2]]) + taper([[106, 72, 2.4], [112, 70, 2]]), '#1a0a06'), ...cult]),
    stroke('M88 70l6 4M112 70l-6 4', 1, '#c8c8d0', 'stroke-dasharray="1.4 1"'),
    specks(R, 40, 40, 10, 160, 120, '#ffb050', 0.3, 1.2),
  ]);
}

/** BR sorcery 4: three armored skeleton knights marching side-on and well apart through a river of lava, skull faces showing under open helms, round shields strapped on their forearms and swords angled up ahead. */
export function sbr4() {
  const R = rng(88004);
  const sk = (x, gy, s) => `<g transform="translate(${x} ${gy}) scale(${s})">${path(taper([[0, -34, 2.4], [-1, -14, 2.2]]) + 'M-7 -34h14v3h-14ZM-5 -14h10v3h-10Z' + taper([[-2, -12, 2.2], [-8, -2, 1.7], [-12, 8, 1.4]]) + taper([[2, -12, 2.2], [8, -2, 1.7], [10, 8, 1.4]]) + 'M-16 7h6v3h-7ZM8 7h7v3h-6Z' + taper([[4, -32, 2], [10, -26, 1.6], [12, -18, 1.3]]) + taper([[-4, -32, 2], [-10, -24, 1.6], [-8, -18, 1.3]]), SIL)}${stroke('M-5 -30q5 3 10 0M-5 -26q5 3 10 0M-4 -22q4 3 8 0', 0.9, '#ffb070')}<g transform="translate(2 -43)">${path('M-5 5a7 7 0 1 1 11 -3l3 2l-3 2l0 4h-9Z', '#e8d8c0', `stroke="${SIL}" stroke-width=".5"`)}${path('M1 -2a2.4 2.6 0 1 0 .01 0Z', '#1a0404')}${circ(1, 0.4, 0.9, '#ff4a1a')}${path('M6 3l1.4 1.4l-1.4 0.6Z', '#1a0404')}${stroke('M1 8v2M3 8v2M5 8v2', 0.6, SIL)}${path('M-8 1Q-8 -9 2 -11Q10 -10 11 -3L8 -3Q7 -8 2 -8Q-4 -7 -5 1Z', SIL, 'stroke="#ffb070" stroke-width=".6"')}</g><g transform="translate(-10 -20)"><ellipse cx="0" cy="0" rx="4" ry="8" fill="#3a1a14" stroke="#ffb070" stroke-width="1"/><circle cx="0" cy="0" r="1.4" fill="#c8a060"/></g>${path(blade(12, -18, -40, 18, 1.8), '#d8d8e0', `stroke="${SIL}" stroke-width=".4"`)}${stroke('M10 -20l4 4', 1.4, '#c8a060')}</g>`;
  return svg(defsBR(), [
    rect('url(#sky)'), path('M0 96V40h20v-8h8v8h16V96ZM156 96V30h16v-8h8v8h20V96ZM60 96V66h10l4 -6l4 6h10V96Z', '#2a1010', `stroke="${SIL}" stroke-width=".8"`), path('M16 50l6 10M170 40l-4 14', 'none', `stroke="${SIL}" stroke-width="1.4"`),
    ground(96, '#2a1010'), path('M-6 116Q60 108 100 114Q150 120 206 112V136Q150 142 100 136Q50 130 -6 138Z', '#ff6a1a', 'filter="url(#glow)"'), path('M-6 120Q60 114 100 120Q150 126 206 118V128Q150 134 100 128Q50 122 -6 130Z', '#fff0a0'),
    `<g filter="url(#rim)">${sk(164, 124, 1.15)}${sk(100, 126, 1.25)}${sk(36, 124, 1.15)}</g>`,
    path(flames(R, 10, 0, 200, 128, 4, 10, 2, 4), 'url(#fire)'),
    specks(R, 40, 0, 20, 200, 120, '#ffb050', 0.3, 1),
  ]);
}

/** BR sorcery 5: a winged demon bursting up through the roof of a burning cathedral, stones and flame exploding outward. */
export function sbr5() {
  const R = rng(88005);
  const d = demonB(100, 100, 56, { armL: [-1.0, -0.6, -1.8, -1.6], armR: [1.0, -0.6, 1.8, -1.6] });
  const wl = membraneWing(d.b.head[0] - 10, d.b.shoulderY + 4, 52, 30, -1), wr = membraneWing(d.b.head[0] + 10, d.b.shoulderY + 4, 52, 30, 1);
  return svg(defsBR(), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [path(wl.skin + wr.skin, SIL), d.svg]), eye(d.b.head[0] - 3, d.b.head[1], 1.4, '#ffb04a'), eye(d.b.head[0] + 3, d.b.head[1], 1.4, '#ffb04a', -1),
    path('M40 128V84L60 70V56L70 46L80 56V70H120V56L130 46L140 56V70L160 84V128Z', '#2a1010', `stroke="${SIL}" stroke-width="1"`), path('M80 78L92 70L104 80L116 70L120 78Z', '#ff8a2a', 'filter="url(#glow)"'),
    path(flames(R, 12, 60, 140, 84, 10, 30, 4, 8), 'url(#fire)'), ground(128, '#140606'),
    ...[[50, 50], [150, 46], [40, 80], [164, 76], [70, 30], [132, 28]].map(([x, y], i) => path(`M${x} ${y}h6v5h-6Z`, '#4a2a1a', `transform="rotate(${i * 30} ${x} ${y})"`)).join(''),
    specks(R, 40, 0, 0, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** BR sorcery 6: three burning skeleton riders spread wide apart across a scorched plain, each astride a horse with flaming mane, a clear head on an arched neck and four galloping legs. */
export function sbr6() {
  const R = rng(88006);
  return svg(defsBR(), [
    rect('url(#sky)'), ground(124, '#2a1008'),
    `<g filter="url(#rim)">${cavHorse(30, 112, 0.78)}${cavHorse(100, 104, 0.78)}${cavHorse(168, 118, 0.78)}</g>`,
    maneFire(30, 112, 0.78, 11), maneFire(100, 104, 0.78, 21), maneFire(168, 118, 0.78, 31),
    path(flames(R, 14, 0, 200, 128, 4, 12, 2, 5), 'url(#fire)', 'opacity=".8"'), path(cloud(4, 116, 14) + cloud(70, 110, 12) + cloud(136, 122, 12), '#5a2a1a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 40, 0, 20, 200, 124, '#ffb050', 0.3, 1.2),
  ]);
}

/** BR sorcery 7: a vast fanged maw tearing open in the ground, fire roaring up as soldiers tumble in. */
export function sbr7() {
  const R = rng(88007);
  const teeth = Array.from({ length: 12 }, (_, i) => `M${30 + i * 12} 100l6 14l6 -14ZM${36 + i * 12} 128l6 -12l6 12Z`).join('');
  return svg(defsBR(), [
    rect('url(#sky)'), ground(100, '#2a1008'),
    path('M20 100Q100 86 180 100Q170 132 100 134Q30 132 20 100Z', '#ff6a1a', 'filter="url(#glow)"'), path('M30 102Q100 92 170 102Q160 126 100 128Q40 126 30 102Z', '#1a0404'),
    path(teeth, '#e8d8c0', `stroke="${SIL}" stroke-width=".6"`), path(flames(R, 10, 60, 140, 120, 10, 30, 4, 8), 'url(#fire)'),
    ...[[70, 108, -60], [110, 112, 50], [140, 104, -80]].map(([x, y, a]) => flung2(x, y, a)).join(''),
    troop(R, 0, 30, 100, 10, '#140606'), troop(R, 170, 200, 100, 10, '#140606'),
    specks(R, 40, 20, 20, 180, 120, '#ffb050', 0.3, 1.2),
  ]);
}
const flung2 = (x, y, a) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 18, stance: 1.4, armL: [-1.2, -0.6, -2, -1.4], armR: [1.2, -0.6, 2, -1.4] }))}</g>`;

/** BR sorcery 8+: a horned demon silhouette towering across the sky above a world in flames. */
export function sbr8() {
  const R = rng(88008);
  const d = demonB(100, 160, 120, { armL: [-1.2, -0.4, -2.2, -1.2], armR: [1.2, -0.4, 2.2, -1.2] });
  return svg(defsBR(), [
    rect('url(#sky)'),
    `<circle cx="100" cy="60" r="70" fill="#ff6a1a" opacity=".45" filter="url(#glow)"/><g filter="url(#rim)">${d.svg}</g>`, eye(d.b.head[0] - 4, d.b.head[1], 2.4, '#ff6a1a'), eye(d.b.head[0] + 4, d.b.head[1], 2.4, '#ff6a1a', -1),
    path('M-6 112L30 90L60 104L100 80L140 102L170 86L206 100V146H-6Z', '#140606'), path(flames(R, 20, 0, 200, 126, 10, 34, 4, 9), 'url(#fire)'),
    ...Array.from({ length: 6 }, () => { const x = between(R, 0, 200), y = between(R, 10, 70); return beam(x - 20, y - 40, x, y, 0.5, 4, 'url(#fire)', 0.6) + fireball(x, y, 3); }).join(''),
    specks(R, 60, 0, 0, 200, 140, '#ffb050', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ red-green */

/** RG sorcery 1: a wild boar with snout, tusks and a bristling back ridge crashing through a burning thicket, embers streaming off it. */
export function srg1() {
  const R = rng(89001);
  const boar = `<g transform="translate(96 108) scale(1.4)">${solid(smooth([[-24, 2], [-24, -8], [-14, -16], [0, -18], [12, -14], [18, -6], [16, 4], [-16, 6]]) + 'M14 -10L22 -8L30 -2L32 2L24 4L16 2Z' + 'M14 -12l-2 -6 5 3Z' + 'M-16 -14l2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -5 3 5Z' + taper([[10, 2, 4], [12, 10, 3], [14, 16, 2.4]]) + taper([[2, 4, 4], [0, 10, 3], [-2, 16, 2.4]]) + taper([[-14, 2, 5], [-18, 10, 3.4], [-20, 16, 2.4]]) + taper([[-8, 4, 5], [-8, 10, 3.4], [-6, 16, 2.4]]) + taper([[-22, -2, 1.6], [-28, 0, 1]]), SIL)}<path d="M26 2q4 -2 4 -8q2 6 -3 9Z" fill="#f0e8d0"/><circle cx="31" cy="0" r=".8" fill="#3a2a1a"/></g>`;
  return svg(defsRG(), [
    rect('url(#sky)'), ground(128, '#3a2a10'),
    path('M10 128l10 -30 6 30ZM30 128l12 -24 4 24ZM150 128l12 -30 6 30ZM174 128l10 -22 6 22Z', '#2a2a10'), path(flames(R, 10, 0, 60, 112, 8, 22, 4, 7) + flames(R, 10, 140, 200, 112, 8, 22, 4, 7), 'url(#fire)'),
    `<g filter="url(#rim)">${boar}</g>`, eye(122, 96, 1, '#ffb04a'),
    path(flames(R, 6, 74, 104, 88, 4, 10, 2, 4), 'url(#fire)'), specks(R, 30, 40, 40, 160, 120, '#ffb050', 0.3, 1),
  ]);
}

/** RG sorcery 2: a hulking troll ripping a tree out by its roots and hurling it, soil spraying. */
export function srg2() {
  const R = rng(89002);
  const t = biped({ x: 66, ground: 128, h: 72, build: 1.5, stance: 1.3, armL: [-0.6, 0.6, -1.0, 1.6], armR: [1.0, -1.0, 2.0, -1.6] });
  const [hx, hy] = t.hands.R;
  return svg(defsRG(), [
    rect('url(#sky)'), ground(128, '#3a2a10'), path('M120 128l10 -6 10 6Z', '#4a3a14'),
    g('filter="url(#rim)"', [fig(t), path(`M${r1(t.head[0] + 4)} ${r1(t.head[1] + 2)}l6 2l-6 2Z`, SIL)]),
    `<g transform="rotate(-18 ${r1(hx)} ${r1(hy)})">${path(taper([[hx, hy, 4], [hx + 50, hy, 3], [hx + 70, hy, 2]]), '#3a2a14')}${path(cloud(hx + 70, hy, 14) + cloud(hx + 58, hy - 6, 10), '#3a6a1a')}${path(`M${r1(hx - 6)} ${r1(hy)}l-6 -6M${r1(hx - 6)} ${r1(hy)}l-8 2M${r1(hx - 6)} ${r1(hy)}l-6 6`, 'none', 'stroke="#3a2a14" stroke-width="1.6"')}</g>`,
    ...Array.from({ length: 10 }, () => { const x = between(R, hx - 16, hx + 6), y = between(R, hy - 6, hy + 20); return path(`M${r1(x)} ${r1(y)}l3 -2 2 3 -3 2Z`, '#5a4a20'); }).join(''),
    specks(R, 20, 0, 0, 200, 120, '#ffe08a', 0.3, 0.8),
  ]);
}

/** RG sorcery 3: a wildfire racing through a forest as a herd of deer bounds away ahead of the flames. */
export function srg3() {
  const R = rng(89003);
  const deer = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-16, 0], [-14, -10], [-2, -12], [8, -10], [12, -4], [8, 2], [-10, 2]]) + taper([[8, -8, 5], [14, -18, 4], [16, -22, 3]]) + 'M14 -24L22 -22L24 -20L18 -18Z' + taper([[8, 0, 3], [14, 4, 2.2], [20, 2, 1.6]]) + taper([[4, 0, 3], [10, 8, 2.2], [16, 10, 1.6]]) + taper([[-12, 0, 3.4], [-20, 4, 2.4], [-26, 6, 1.6]]) + taper([[-8, 0, 3.4], [-12, 8, 2.4], [-18, 10, 1.6]]), SIL)}${stroke('M16 -24l-2 -8M14 -30l-4 -2M18 -24l4 -8M22 -30l3 -2', 1, SIL)}</g>`;
  return svg(defsRG(), [
    rect('url(#sky)'), path(cloud(40, 30, 40) + cloud(90, 20, 30), '#3a1a0a', 'filter="url(#smoke)"'),
    g('', Array.from({ length: 6 }, (_, i) => pine(i * 18 + 4, 126, between(R, 40, 60), '#1a1408'))), path(flames(R, 16, 0, 100, 120, 14, 40, 5, 10), 'url(#fire)'),
    g('', Array.from({ length: 4 }, (_, i) => pine(130 + i * 20, 126, between(R, 40, 54), '#2a3a14'))), ground(126, '#3a2a10'),
    `<g filter="url(#rim)">${deer(130, 112, 1.1)}${deer(160, 104, 0.9)}${deer(110, 104, 0.8)}</g>`,
    specks(R, 40, 0, 0, 120, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** RG sorcery 4: a red dragon curled around its clutch of glowing eggs in the crater of a jungle volcano, wings folded over them. */
export function srg4() {
  const R = rng(89004);
  const curl = taper([[56, 92, 5], [60, 84, 8], [76, 76, 12], [104, 74, 13], [130, 80, 11], [144, 90, 8], [138, 98, 6], [118, 100, 4], [96, 98, 3]]);
  const head = 'M52 92L36 86L26 90L32 96L44 98Z' + 'M40 86l-4 -8 6 5Z';
  const wing = membraneWing(104, 72, 40, 22, 1);
  return svg(defsRG(), [
    rect('url(#sky)'), path('M-6 128L44 70H156L206 128Z', '#2a2410'), path('M44 70Q100 60 156 70L150 100Q100 92 50 100Z', '#ff8a2a', 'filter="url(#glow)"'), path('M52 74Q100 66 148 74L144 96Q100 88 56 96Z', '#5a1a08'),
    ...[[84, 88], [98, 90], [112, 88], [92, 82], [106, 82]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="7" fill="#e87a2a" stroke="${SIL}" stroke-width=".8"/>` + pool(`eg${x}${y}`, x, y, 6, '#ffd08a', 0.6)).join(''),
    g('filter="url(#rim)"', [path(wing.skin + curl + head, SIL)]), eye(36, 90, 1.1, '#ffe04a'),
    g('', Array.from({ length: 10 }, (_, i) => oak(R, i * 22, 140, between(R, 20, 30), '#2a4a14'))),
    path(cloud(100, 40, 30), '#3a2a14', 'opacity=".6" filter="url(#smoke)"'),
    specks(R, 30, 40, 20, 160, 120, '#ffb050', 0.3, 1),
  ]);
}

/** RG sorcery 5: two giants grappling shoulder to shoulder in a mountain pass, clearly separate bodies straining, boulders tumbling down the slopes. */
export function srg5() {
  const R = rng(89005);
  const a = biped({ x: 66, ground: 130, h: 96, build: 1.5, stance: 1.6, armL: [-0.4, 0.6, -0.6, 1.4], armR: [1.2, -0.6, 2.4, -0.6] });
  const b = biped({ x: 138, ground: 130, h: 92, build: 1.5, stance: 1.6, armL: [1.2, -0.6, 2.4, -0.6], armR: [0.4, 0.6, 0.6, 1.4] });
  return svg(defsRG(), [
    rect('url(#sky)'), path('M-6 146V40L30 60L40 30V146ZM206 146V36L170 56L160 26V146Z', '#3a2a14'),
    g('filter="url(#rim)"', [`<g transform="rotate(10 66 130)">${fig(a)}${path(horns(a, 0.6), SIL)}</g>`, `<g transform="rotate(-10 138 130)">${fig(b)}</g>`]),
    ...[[26, 70], [176, 60], [32, 96], [170, 90], [14, 50]].map(([x, y], i) => path(`M${x} ${y}l8 -4 4 8 -8 4Z`, '#5a4a2a', `transform="rotate(${i * 30} ${x} ${y})" stroke="${SIL}" stroke-width=".6"`) + stroke(`M${x + 4} ${y - 8}l${x < 100 ? -2 : 2} -6`, 0.6, '#a8906a', 'opacity=".6"')).join(''),
    ground(130, '#3a2a10'), path(cloud(60, 130, 16) + cloud(140, 130, 16), '#a8906a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 30, 0, 0, 200, 126, '#ffe08a', 0.3, 0.9),
  ]);
}

/** RG sorcery 6: a pack of three wolves at full gallop across a burning plain, pointed ears and long muzzles, sturdy legs reaching and pushing, bright fire-orange manes streaming sparks. */
export function srg6() {
  const R = rng(89006);
  const ws = [[150, 70, 0.78, 61], [64, 88, 0.88, 62], [136, 112, 1.12, 63]];
  return svg(defsRG(), [
    rect('url(#sky)'), ground(124, '#5a3a10'), path(flames(R, 14, 0, 200, 124, 4, 14, 2, 5), 'url(#fire)', 'opacity=".8"'),
    `<g filter="url(#rim)">${ws.map(([x, y, s]) => wolfP(x, y, s)).join('')}</g>`,
    ws.map(([x, y, s, k]) => wolfFire(x, y, s, k)).join(''),
    specks(R, 50, 0, 20, 200, 124, '#ffb050', 0.3, 1.2),
  ]);
}

/** RG sorcery 7: a volcanic forest god rising, a giant of burning bark with a crown of flaming branches. */
export function srg7() {
  const R = rng(89007);
  const t = biped({ x: 100, ground: 140, h: 100, build: 1.4, stance: 1.0, armL: [-1.0, -0.6, -1.8, -1.6], armR: [1.0, -0.6, 1.8, -1.6] });
  const crown = taper([[100, t.head[1] - 6, 4], [88, t.head[1] - 22, 2], [80, t.head[1] - 30, 1]]) + taper([[100, t.head[1] - 6, 4], [112, t.head[1] - 22, 2], [122, t.head[1] - 28, 1]]) + taper([[100, t.head[1] - 6, 3], [100, t.head[1] - 28, 1.4]]);
  return svg(defsRG(), [
    rect('url(#sky)'), g('', Array.from({ length: 9 }, (_, i) => oak(R, i * 24, 136, between(R, 30, 44), '#1e2a10'))),
    g('filter="url(#rim)"', [`<g fill="#2a1a0a">${t.far}${t.near}</g>`, path(crown, '#2a1a0a')]),
    stroke(`M${r1(t.head[0] - 8)} ${r1(t.shoulderY + 10)}l4 14l-4 12M${r1(t.head[0] + 8)} ${r1(t.shoulderY + 14)}l-4 12l4 14M${r1(t.head[0])} ${r1(t.hipY - 10)}v20`, 1.6, '#ff6a1a', 'filter="url(#glow)"'),
    path(flames(R, 6, 80, 122, t.head[1] - 24, 6, 16, 2, 5), 'url(#fire)'), ...[t.hands.L, t.hands.R].map(([x, y]) => path(flames(R, 3, x - 4, x + 4, y - 2, 6, 12, 2, 4), 'url(#fire)')).join(''),
    eye(t.head[0] - 3, t.head[1] + 2, 1.4, '#ffe04a'), eye(t.head[0] + 3, t.head[1] + 2, 1.4, '#ffe04a', -1),
    ground(136, '#3a2a10'), specks(R, 40, 0, 0, 200, 130, '#ffb050', 0.3, 1.2),
  ]);
}

/** RG sorcery 8+: a continent cracking apart with rivers of lava as colossal beasts roam the burning wilds. */
export function srg8() {
  const R = rng(89008);
  return svg(defsRG(), [
    rect('url(#sky)'), path('M-6 70L30 50L60 64L100 40L140 60L170 46L206 58V146H-6Z', '#3a3a14'),
    path('M20 146L40 110L30 90L60 70M100 146L110 110L96 84L120 60M170 146L160 116L180 90', 'none', 'stroke="#ff6a1a" stroke-width="4" filter="url(#glow)"'), path('M20 146L40 110L30 90L60 70M100 146L110 110L96 84L120 60M170 146L160 116L180 90', 'none', 'stroke="#fff0a0" stroke-width="1.4"'),
    `<g filter="url(#rim)">${beast4(64, 100, 1.4)}${beast4(140, 110, 1.6, -1)}${beast4(110, 76, 0.8)}</g>`,
    g('', Array.from({ length: 8 }, (_, i) => oak(R, i * 28, 146, between(R, 14, 22), '#1e2a10'))),
    path(cloud(40, 30, 30) + cloud(160, 26, 34), '#3a1a0a', 'opacity=".6" filter="url(#smoke)"'),
    specks(R, 40, 0, 0, 200, 140, '#ffb050', 0.3, 1.2),
  ]);
}
