// Enchantments, part 5: blue-black, blue-green and blue-red lasting magic, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, glyph, rays, sparkles, troop, flame, wave } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsUB = (stops, extra) => base(stops ?? [[0, '#0a0622'], [0.55, '#2c2a6e'], [1, '#3e6aa8']], '#cfc4ff', extra);
const defsUG = (stops, extra) => base(stops ?? [[0, '#0a2a3e'], [0.55, '#1e6a70'], [1, '#9ad8a0']], '#d4ffe8', extra);
const defsUR = (stops, extra) => base(stops ?? [[0, '#0a1440'], [0.5, '#3a3a8a'], [1, '#e8743a']], '#ffe4cc', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy, h, build: 0.95, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const knight = (x, gy, h, arms) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.7, ...arms }); return { b, svg: fig(b) + path(helmOf(b), SIL) }; };
const flatGlyph = (x, y, r, k, c, n = 10) => `<g transform="translate(${x} ${y}) scale(1 ${k})">${glyph(0, 0, r, c, n)}</g>`;
const glowGlyph = (x, y, r, c, n = 8) => `<g filter="url(#glow)" opacity=".7">${glyph(x, y, r, c, n)}</g>${glyph(x, y, r, c, n)}`;
const glowFlat = (x, y, r, k, c, n = 10) => `<g filter="url(#glow)" opacity=".7">${flatGlyph(x, y, r, k, c, n)}</g>${flatGlyph(x, y, r, k, c, n)}`;
const ship = (x, y, s, a = 0, fill = SIL) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24M-10 0V-16" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1ZM-9 -15Q-2 -10 -2 -3H-9Z" fill="${fill}"/></g>`;
const waves = (R, n, x0, x1, y0, y1, color, op = 0.6) => stroke(Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), w = between(R, 4, 10); return `M${r1(x)} ${r1(y)}q${r1(w / 2)} -2 ${r1(w)} 0`; }).join(''), 0.7, color, `opacity="${op}"`);
const fish = (x, y, s, dir = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})"><path d="M8 0Q2 -5 -6 -3L-11 -7L-10 0L-11 7L-6 3Q2 5 8 0Z" fill="${fill}"/></g>`;
const bubbles = (R, n, x0, y0, x1, y1, c) => Array.from({ length: n }, () => `<circle cx="${r1(between(R, x0, x1))}" cy="${r1(between(R, y0, y1))}" r="${r1(between(R, 0.6, 1.8))}" fill="none" stroke="${c}" stroke-width=".5" opacity=".8"/>`).join('');
const leaf = (x, y, s, a, c) => `<path d="M0 0Q${r1(s * 0.5)} ${r1(-s * 0.4)} ${s} 0Q${r1(s * 0.5)} ${r1(s * 0.4)} 0 0Z" fill="${c}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})"/>`;
const fireball = (x, y, r) => circ(x, y, r * 2.2, '#ff7a2a', 'opacity=".45" filter="url(#glow)"') + circ(x, y, r, 'url(#fire)') + circ(x, y, r * 0.45, '#fff6c4');

/** A deer facing right, hooves on y = 0; `antler` adds a stag's rack. */
const deerD = (antler) => smooth([[-19, -28], [-12, -34], [4, -34], [13, -32], [17, -25], [12, -18], [-4, -17], [-15, -18], [-20, -23]]) +
  taper([[11, -28, 9], [17, -38, 6], [20, -45, 4.6]]) + smooth([[17, -48], [22, -50], [28, -47], [33, -44], [34, -41, 0], [29, -40], [22, -41], [18, -43]]) +
  'M19 -47Q12 -53 9 -51Q13 -46 18 -45ZM21 -48Q19 -56 23 -58Q25 -52 23 -47Z' + taper([[-19, -28, 3], [-23, -26, 2]]) +
  taper([[12, -22, 5], [14, -12, 2.8], [13, -4, 2], [14, 0, 1.8]]) + taper([[7, -21, 5], [5, -11, 2.8], [6, -4, 2], [6, 0, 1.8]]) +
  taper([[-14, -24, 8], [-9, -14, 3.4], [-13, -5, 2.2], [-12, 0, 1.8]]) + taper([[-9, -22, 7], [-4, -13, 3.2], [-7, -5, 2.2], [-6, 0, 1.8]]) +
  (antler ? taper([[21, -49, 1.8], [19, -58, 1.4], [13, -66, 1], [10, -72, 0.6]]) + taper([[19, -57, 1.1], [25, -63, 0.7]]) + taper([[15, -63, 1], [16, -71, 0.6]]) + taper([[23, -49, 1.8], [27, -58, 1.4], [33, -64, 1], [38, -68, 0.6]]) + taper([[27, -58, 1], [25, -66, 0.6]]) : '');
const deer = (x, y, s, antler, flip = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(deerD(antler), fill)}</g>`;

/** A squat frog sitting facing right in three-quarter view, belly on y = 0: wide head, two bulging eyes on top, folded hind leg, small front legs. */
const frogD = () => smooth([[-15, 0], [-17, -6], [-12, -11], [-2, -12], [8, -12], [16, -10], [22, -6], [21, -3], [14, -1], [2, 0]]) +
  'M5.4 -13.5a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM13 -12.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0 -6.6 0Z' +
  smooth([[-17, -1], [-15, -9], [-6, -10], [-1, -5], [-3, 0]]) + taper([[-6, 0, 3], [6, 1, 2.4], [11, 1.4, 1.6]]) + 'M10 0l5 -0.8l-1 1.8l2 1l-6 0.6Z' +
  taper([[12, -4, 3], [14, 0, 2.2], [15, 1.4, 1.8]]) + 'M13 1l5 -0.4l-1 1.8Z' + taper([[17, -4, 2.4], [19, 0, 1.8], [20, 1.4, 1.4]]) + 'M18.6 1l4 0l-2 1.4Z';
const frog = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(frogD())}</g>`;
/** Light detail lines and eyes laid over a frog drawn with frog() at the same x, y, s. */
const frogLines = (x, y, s, c, eyeC = '#ffe04a') => `<g transform="translate(${x} ${y}) scale(${s})">${stroke('M-15 -2Q-14 -9 -6 -9Q-1 -6 -2 -1M22 -5.4Q17 -4.4 10 -6', 0.5, c, 'opacity=".85"')}</g>` +
  eye(x + 9.6 * s, y - 14.2 * s, 1.2 * s, eyeC) + eye(x + 16.6 * s, y - 13.2 * s, 1 * s, eyeC);
/** A fish facing right with forked tail, dorsal and side fins. */
const fishD = () => smooth([[-10, 0], [-4, -5], [4, -6], [10, -3], [13, 0], [10, 3], [4, 5], [-4, 4]]) + 'M-8 0L-18 -8L-15 0L-18 8Z' + 'M-3 -4.6L1 -11L7 -5Z' + 'M1 2L-3 8L6 3.4Z' + 'M-4 4L-7 8L-1 4.4Z';

/** A sea turtle swimming right, shell top near y = -30, belly on y = 0. */
const turtleD = () => 'M-40 0Q-38 -28 -2 -30Q34 -28 40 -2Q20 6 -2 6Q-24 6 -40 0Z' +
  taper([[34, -6, 11], [44, -10, 9], [52, -10, 7]]) + smooth([[48, -16], [58, -16], [64, -11], [60, -6], [50, -5]]) +
  taper([[18, 2, 9], [32, 12, 6], [46, 20, 2]]) + taper([[-26, 2, 8], [-38, 10, 4.6], [-46, 13, 1.6]]) + taper([[-38, -2, 4], [-46, 0, 1.4]]);
const turtle = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(turtleD())}</g>`;

/** A lizard crawling right, feet on y = 0. */
const lizardD = () => taper([[-30, -2, 1], [-20, -3, 3], [-8, -4, 6], [4, -4, 6.4], [12, -4, 4.4]]) + smooth([[10, -7], [18, -7], [23, -4], [18, -2], [10, -2]]) +
  taper([[6, -3, 2.4], [10, 0, 1.6]]) + taper([[2, -3, 2.4], [-1, 0, 1.6]]) + taper([[-8, -3, 2.6], [-4, 0, 1.6]]) + taper([[-11, -3, 2.6], [-15, 0, 1.6]]);
const lizard = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(lizardD())}</g>`;

const bird = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-8, 2], [0, -2], [10, -2], [14, 0], [10, 4], [-2, 5]]) + 'M13 -2L18 0L13 2Z' + 'M2 -1Q-4 -14 -14 -16Q-6 -6 -4 2Z' + 'M4 -1Q12 -12 22 -14Q14 -4 8 2Z' + 'M-8 2L-16 0L-14 6Z')}</g>`;

const dragon = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(membraneWing(-4, -2, 44, 30, -1).skin + membraneWing(6, -4, 28, 32, 1).skin + smooth([[-14, 4], [-8, -4], [8, -6], [18, -2], [12, 6], [-6, 8]]) + taper([[14, -2, 6], [26, -14, 4.6], [34, -24, 3.6]]) + 'M32 -30L46 -28L53 -22L41 -19L33 -22Z' + 'M34 -30l-5 -7 7 3ZM38 -30l-1 -8 5 5Z' + taper([[-12, 4, 4], [-26, 10, 2.6], [-38, 4, 1.6], [-44, -4, 1]]) + taper([[4, 6, 3], [6, 14, 2]]) + taper([[-6, 6, 3], [-8, 14, 2]]))}</g>`;


/* ------------------------------------------------------------------ blue-black */

/** UB enchantment 2: a hooded spy in profile against a moonlit blue window, one finger pressed across her lips for silence, a sealed letter held in her other hand with a small violet eye-sigil of secrecy glowing above its seal. */
export function eub2() {
  const R = rng(99502);
  const prof = smooth([[-0.8, -0.2], [-0.5, -0.95], [0.1, -1.05], [0.6, -0.75], [0.8, -0.3], [1.2, 0.05, 0], [0.86, 0.22], [0.98, 0.4], [0.86, 0.55], [0.86, 0.72], [0.4, 0.98], [-0.4, 0.8]]);
  const b = biped({ x: 140, ground: 130, h: 72, build: 0.92, robe: 1, head: prof, armR: [0.8, 0.8, -0.27, -0.25], armL: [0.4, 1.0, 1.4, 1.1] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const hood = smooth([[hx + u * 0.15, hy - u * 0.98], [hx - u * 0.55, hy - u * 0.95], [hx - u * 1.0, hy - u * 0.1], [hx - u * 0.85, hy + u * 0.9], [hx - u * 0.1, hy + u * 1.1], [hx - u * 0.15, hy + u * 0.1], [hx + u * 0.25, hy - u * 0.55]]);
  const finger = taper([[rx, ry - u * 0.1, u * 0.26], [hx + u * 0.66, hy + u * 0.05, u * 0.2]]);
  const ex = lx - 8, ey = ly - 1;
  return svg(defsUB([[0, '#080620'], [0.6, '#221e58'], [1, '#3a3a7a']]), [
    rect('url(#sky)'), path('M112 108V40a28 28 0 0 1 56 0V108Z', '#5a9ad8', 'opacity=".7"'), moon(152, 30, 9, '#e8f4ff', 3), stroke('M140 12V108M112 66h56', 1.6, '#1a1848'),
    beam(140, 50, 80, 130, 10, 34, '#9ac8ff', 0.14), ground(130, '#120e2a'),
    path(cloud(30, 128, 24) + cloud(70, 132, 22), '#6a4ab0', 'opacity=".35" filter="url(#soft)"'),
    pool('sec', ex, ey, 30, '#b070ff', 0.65),
    g('filter="url(#rim)"', [fig(b), path(hood + finger, SIL)]),
    `<g transform="translate(${r1(ex)} ${r1(ey)}) rotate(-12)"><path d="M-9 -6H9V6H-9Z" fill="#d8d0f0" stroke="${SIL}" stroke-width=".5"/><path d="M-9 -6L0 1L9 -6" fill="none" stroke="#6a5a9a" stroke-width=".6"/></g>`,
    circ(ex, ey + 1, 2.6, '#8a3ae0'), `<g transform="translate(${r1(ex)} ${r1(ey + 1)}) scale(.36)">${eye(0, 0, 4, '#f0d8ff')}</g>`,
    path(taper([[lx + 1, ly, u * 0.42], [lx - 3.4, ly - 1.2, u * 0.22]]), SIL),
    glowGlyph(ex, ey - 16, 6, '#d0a8ff', 6),
    eye(hx + u * 0.35, hy - u * 0.1, u * 0.09, '#9ad8ff'),
    sparkles(R, 8, 40, 30, 110, 110, '#c8b0ff', 1.4), specks(R, 20, 0, 0, 200, 120, '#9ac8ff', 0.3, 0.8, 0.6),
  ]);
}

/** UB enchantment 3: a hooded sorcerer working a soldier like a puppet, violet threads running from her fingers to his limbs while his eyes glow blank blue under a turning mind-rune. */
export function eub3() {
  const R = rng(99503);
  const s = robed(52, 124, 66, { armR: [1.0, -0.3, 2.1, -1.1], armL: [-0.7, 0.2, -1.6, -0.5] }, 1);
  const k = knight(146, 124, 54, { armL: [0.8, 0.2, 1.3, 0.6], armR: [0.8, 0.2, 1.3, 0.6] });
  const ku = k.b.unit, [kx, ky] = k.b.head;
  const tops = [[kx - 14, 30], [kx - 4, 26], [kx + 6, 28], [kx + 14, 32]];
  const ends = [k.b.hands.L, [kx, ky - ku * 0.6], k.b.hands.R, [kx + ku * 0.6, k.b.hipY + ku * 1.6]];
  return svg(defsUB([[0, '#0c0628'], [0.55, '#3a2a7a'], [1, '#5a7ac0']]), [
    rect('url(#sky)'), ridge(R, 104, 4, 5, '#2a2a60'), ground(122, '#140e2c'),
    pool('mind', kx, ky - 30, 36, '#8a5aff', 0.6), glowFlat(kx, 30, 20, 0.35, '#d0a8ff', 10),
    stroke(`M${r1(s.b.hands.R[0])} ${r1(s.b.hands.R[1])}Q90 20 ${kx - 4} 30M${r1(s.b.hands.L[0])} ${r1(s.b.hands.L[1])}Q80 30 ${kx - 14} 30`, 0.8, '#d0a8ff', 'opacity=".8"'),
    g('filter="url(#rim)"', [s.svg, k.svg]),
    ...tops.map(([x, y], i) => stroke(`M${r1(x)} ${r1(y)}L${r1(ends[i][0])} ${r1(ends[i][1])}`, 0.6, '#e8d0ff', 'opacity=".85"') + stroke(`M${r1(x)} ${r1(y)}L${r1(ends[i][0])} ${r1(ends[i][1])}`, 2, '#a86aff', 'opacity=".35" filter="url(#glow)"')),
    eye(kx - ku * 0.25, ky - ku * 0.05, ku * 0.12, '#7ae0ff'), eye(kx + ku * 0.25, ky - ku * 0.05, ku * 0.12, '#7ae0ff'),
    pool('hd', s.b.hands.R[0], s.b.hands.R[1], 8, '#c890ff', 0.8),
    sparkles(R, 10, 20, 10, 190, 100, '#d0b8ff', 1.5), specks(R, 24, 0, 0, 200, 110, '#9ac8ff', 0.3, 0.8, 0.6),
  ]);
}

/** UB enchantment 4: a wrecked ship lying on the dark sea floor with keel, bow and broken masts, a violet curse-sigil glowing in the hole in its hull as three drowned sailors drift limply up out of it, arms trailing, toward the pale blue light above. */
export function eub4() {
  const R = rng(99504);
  const hull = 'M22 126Q24 112 36 106L144 100Q160 96 170 84L176 82Q178 102 166 116Q150 128 120 130Q70 132 22 126Z' + 'M170 86L194 72L195 75L172 90Z' +
    taper([[78, 104, 4], [74, 80, 3.2], [72, 64, 2.6]]) + 'M70.6 65L72 58L73.4 62L75 57L74 66Z' + taper([[124, 102, 3.6], [132, 84, 2.8]]) + 'M130 85L135 79L134 84L137 82L133 88Z' +
    taper([[66, 82, 1.6], [84, 78, 1.4]]) + taper([[150, 112, 1.6], [162, 132, 1.2]]) + 'M30 106L26 100L34 104Z';
  const drown = (x, y, h, a) => { const b = biped({ x: 0, ground: 0, h, build: 0.9, stance: 0.25, armL: [0.3, 1.0, 0.7, 2.1], armR: [0.5, 0.9, 1.1, 1.9] }); const u = b.unit, [hx, hy] = b.head; return `<g transform="translate(${x} ${y}) rotate(${a})">${fig(b)}${path(taper([[hx - u * 0.3, hy - u * 0.6, u * 0.5], [hx - u * 0.8, hy + u * 0.6, u * 0.3], [hx - u * 0.6, hy + u * 1.6, u * 0.1]]) + taper([[hx + u * 0.3, hy - u * 0.6, u * 0.4], [hx + u * 0.9, hy + u * 0.4, u * 0.2]]), SIL)}</g>`; };
  const men = [[64, 80, 28, -100], [100, 56, 24, 60], [140, 72, 26, 120]];
  return svg(defsUB([[0, '#3a7ab8'], [0.45, '#1a2e6a'], [1, '#0e0820']]), [
    rect('url(#sky)'), ...[[50, 0.18], [96, 0.22], [150, 0.16]].map(([x, o]) => beam(x + 20, -6, x - 10, 120, 6, 18, '#bfe4ff', o)),
    stroke('M-6 6Q30 2 60 6T120 6T206 6', 1, '#d8f0ff', 'opacity=".6"'),
    path('M-6 146V126Q40 118 100 124Q160 118 206 128V146Z', '#0c0a1c'),
    pool('curse', 96, 114, 50, '#9a4aff', 0.6),
    g('filter="url(#rim)"', [path(hull, SIL), path('M186 128q-2 -18 4 -30M192 128q4 -14 0 -24M10 128q2 -12 -2 -20', 'none', `stroke="${SIL}" stroke-width="2"`), ...men.map(([x, y, h, a]) => drown(x, y, h, a))]),
    path('M86 118L92 108L102 110L106 120L96 124Z', '#3a1a5a'), glowGlyph(96, 116, 7, '#d8a8ff', 6),
    stroke('M40 112L140 106M50 120L150 112', 0.5, '#6a5a9a', 'opacity=".6"'),
    ...men.map(([x, y]) => stroke(`M${x} ${y + 12}q-3 -8 0 -16q3 -8 0 -14`, 0.6, '#c090ff', 'opacity=".5" stroke-dasharray="1 2"')),
    bubbles(R, 22, 50, 10, 150, 90, '#d8f0ff'), fish(176, 40, 0.9, -1, '#1a2048'), fish(26, 60, 0.7, 1, '#1a2048'),
    specks(R, 40, 0, 0, 200, 130, '#bfe4ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB enchantment 5: a vast shadow kraken lurking under a lone ship on a moonlit sea, its violet eye burning in the blue deep and its arms rising up around the hull inside a ring of cursed runes. */
export function eub5() {
  const R = rng(99505);
  const sea = 58;
  const tent = (pts, w) => taper(pts.map(([x, y], i) => [x, y, w * (1 - (i / pts.length) * 0.85)]));
  const head = smooth([[66, 140], [60, 112], [72, 92], [100, 86], [128, 92], [140, 112], [134, 140]]);
  const arms = tent([[74, 118], [50, 102], [52, 76], [66, 60], [78, 56], [82, 62], [76, 64]], 11) + tent([[126, 118], [150, 104], [150, 78], [136, 60], [122, 56], [118, 62], [124, 64]], 11) +
    tent([[70, 130], [36, 122], [20, 100], [24, 82], [32, 80], [32, 88]], 8) + tent([[130, 130], [164, 124], [182, 104], [178, 84], [170, 82], [170, 90]], 8) + tent([[88, 130], [80, 140]], 9) + tent([[112, 130], [120, 140]], 9);
  return svg(defsUB([[0, '#120a30'], [0.4, '#3a2a6a'], [1, '#5a5a9a']], [lin('deep', [[0, '#2a6ab0'], [0.5, '#16306a'], [1, '#08061a']])]), [
    rect('url(#sky)'), moon(160, 18, 9, '#e8e0ff', 3), path(cloud(30, 16, 28) + cloud(110, 10, 22), '#2a1e50', 'opacity=".8"'),
    path(`M-6 ${sea}H206V146H-6Z`, 'url(#deep)'), ...[[40, 0.14], [110, 0.12]].map(([x, o]) => beam(x, sea, x - 16, 140, 4, 16, '#9ad0ff', o)),
    pool('ey', 100, 108, 60, '#8a3aff', 0.5),
    `<g transform="translate(100 ${sea}) scale(1 .3)">${glyph(0, 0, 44, '#c090ff', 12)}</g>`,
    g('filter="url(#rim)"', [solid(head + arms), ship(100, sea - 2, 0.85)]),
    `<g transform="translate(100 ${sea}) scale(1 .3)"><path d="M-44 0A44 44 0 0 0 44 0" fill="none" stroke="#e0c8ff" stroke-width="2.4"/></g>`,
    `<ellipse cx="88" cy="108" rx="7" ry="3.6" fill="#a86aff" filter="url(#glow)"/><ellipse cx="88" cy="108" rx="5" ry="2.4" fill="#e8d0ff"/><ellipse cx="88" cy="108" rx="1.2" ry="2.3" fill="#1a0a24"/>`,
    `<ellipse cx="112" cy="108" rx="7" ry="3.6" fill="#a86aff" filter="url(#glow)"/><ellipse cx="112" cy="108" rx="5" ry="2.4" fill="#e8d0ff"/><ellipse cx="112" cy="108" rx="1.2" ry="2.3" fill="#1a0a24"/>`,
    stroke(`M-6 ${sea}H206`, 1, '#c8e4ff', 'opacity=".7"'), waves(R, 16, 0, 200, sea + 2, sea + 10, '#c8e4ff', 0.5),
    bubbles(R, 14, 60, 66, 140, 100, '#c8e4ff'), sparkles(R, 8, 40, 20, 160, 54, '#e0c8ff', 1.4),
  ]);
}

/* ------------------------------------------------------------------ blue-green */

/** UG enchantment 2: a squat round frog in three-quarter view sitting on a big green lily pad in a misty forest pond, big bulging eyes on top of its head and haunches folded at its sides, while a gentle ring of glowing leaves and blue water droplets circles it. */
export function eug2() {
  const R = rng(99522);
  const body = smooth([[78, 98], [80, 86], [90, 78], [104, 76], [118, 78], [126, 86], [126, 98], [112, 103], [92, 103]]);
  const head = smooth([[88, 86], [90, 76], [100, 72], [112, 73], [120, 78], [120, 86], [110, 90], [96, 90]]);
  const eyes = 'M88 71a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM109 72a5.4 5.4 0 1 0 10.8 0a5.4 5.4 0 1 0 -10.8 0Z';
  const haunch = smooth([[70, 100], [70, 90], [78, 84], [88, 88], [90, 98], [84, 103]]) + smooth([[116, 98], [118, 88], [126, 85], [133, 90], [134, 100], [126, 104]]);
  const toes = (x, y, d) => [-1, 0, 1].map((k) => taper([[x, y, 2], [x + d * 3 + k * 3, y + 2.6, 1.2]])).join('') + `M${x - 5} ${y + 2.4}Q${x} ${y + 4.4} ${x + 5} ${y + 2.4}L${x} ${y}Z`;
  const feet = taper([[74, 100, 4], [66, 104, 2.6]]) + toes(65, 103, -1) + taper([[130, 101, 4], [138, 104, 2.6]]) + toes(139, 103, 1);
  const front = taper([[94, 88, 4.4], [89, 96, 3.4], [92, 103, 2.6]]) + toes(92, 102, -0.4) + taper([[112, 89, 4.2], [118, 96, 3.2], [115, 103, 2.4]]) + toes(115, 102, 0.4);
  const ring = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, x = 102 + Math.cos(a) * 60, y = 92 + Math.sin(a) * 20; return i % 2 ? leaf(x - 3, y, 7, (a * 180) / Math.PI + 90, '#9aff7a') : circ(x, y, 1.8, '#a8e8ff') + circ(x, y, 4, '#6ac8ff', 'opacity=".4" filter="url(#glow)"'); }).join('');
  return svg(defsUG([[0, '#0c2a30'], [0.55, '#1e5a4a'], [1, '#5aa070']]), [
    rect('url(#sky)'), ...[10, 28, 46, 160, 178, 194].map((x, i) => pine(x, 90, 40 + (i % 3) * 10, '#0e2a28')),
    ground(88, '#1a5a7a'), stroke('M0 96h30M150 98h50M10 124h40M150 128h40', 0.8, '#a8e8ff', 'opacity=".5"'),
    pool('lp', 102, 86, 60, '#8affc0', 0.5),
    `<ellipse cx="102" cy="104" rx="54" ry="14" fill="#2f9a3e"/><ellipse cx="102" cy="104" rx="54" ry="14" fill="none" stroke="#9aff8a" stroke-width="1"/>`,
    stroke('M102 104L64 98M102 104L80 116M102 104L128 117M102 104L150 108M102 104L136 94', 0.6, '#1f7a2e'), path('M102 104L156 101L154 109Z', '#1a5a7a'),
    `<ellipse cx="30" cy="118" rx="16" ry="4" fill="#2a8a3a"/><ellipse cx="176" cy="122" rx="14" ry="3.4" fill="#2a8a3a"/>`,
    g('filter="url(#rim)"', [solid(haunch + body + head + eyes + feet + front), stroke('M164 92V56M170 92V62M28 92V66', 1.4, SIL), path('M162 58a2.6 6 0 1 0 5 0ZM168 64a2.4 5.4 0 1 0 4.6 0Z', SIL)]),
    stroke('M90 85Q104 92 120 84', 0.9, '#7ac090'), stroke('M72 99Q72 88 82 86Q90 89 89 99M132 99Q133 89 125 87Q118 89 119 98', 0.7, '#5a9a70', 'opacity=".9"'),
    eye(95, 71, 2.6, '#ffe04a'), eye(115, 72, 2.3, '#ffe04a'), circ(94, 69.5, 0.7, '#ffffff'), circ(114, 70.6, 0.6, '#ffffff'),
    ring,
    path(cloud(30, 96, 18) + cloud(184, 96, 20), '#d8fff0', 'opacity=".35" filter="url(#soft)"'),
    sparkles(R, 10, 20, 20, 180, 66, '#e0ff9a', 1.4), specks(R, 20, 0, 10, 200, 80, '#c8ff9a', 0.4, 1, 0.8),
  ]);
}

/** UG enchantment 3: a merfolk sitting on a jagged sea rock at a forest shore, her fish tail curling down the rock into the water, cupping a glowing sprout in both hands as green vines and blue water spiral up from it together. */
export function eug3() {
  const R = rng(99523);
  const b = biped({ x: 86, ground: 131, h: 70, build: 0.92, armR: [1.1, 1.0, 1.7, 0.45], armL: [-0.7, 1.25, -2.5, 0.55] });
  const u = b.unit, hx = b.head[0], hy = b.head[1], hip = b.hipY;
  const tail = taper([[hx, hip - u * 0.2, u * 1.5], [hx + u * 1.0, hip + u * 0.8, u * 1.15], [hx + u * 2.1, hip + u * 1.7, u * 0.8], [hx + u * 2.5, hip + u * 2.6, u * 0.5], [hx + u * 2.1, hip + u * 3.2, u * 0.3]]);
  const fl = [hx + u * 2.1, hip + u * 3.2];
  const fluke = `M${r1(fl[0] + u * 0.3)} ${r1(fl[1] - u * 0.2)}Q${r1(fl[0] + u * 1.4)} ${r1(fl[1] + u * 0.2)} ${r1(fl[0] + u * 2.0)} ${r1(fl[1] - u * 0.6)}Q${r1(fl[0] + u * 1.2)} ${r1(fl[1] + u * 0.9)} ${r1(fl[0])} ${r1(fl[1] + u * 0.5)}Q${r1(fl[0] - u * 1.2)} ${r1(fl[1] + u * 1.4)} ${r1(fl[0] - u * 2.0)} ${r1(fl[1] + u * 0.9)}Q${r1(fl[0] - u * 1.0)} ${r1(fl[1] + u * 0.3)} ${r1(fl[0] - u * 0.2)} ${r1(fl[1] - u * 0.2)}Z`;
  const hair = taper([[hx - u * 0.2, hy - u * 0.8, u * 1.1], [hx - u * 0.9, hy + u * 0.6, u * 0.9], [hx - u * 1.2, hy + u * 2.2, u * 0.5], [hx - u * 1.0, hy + u * 3.0, u * 0.15]]);
  const rock = 'M50 140L54 124L60 114L68 116L74 106L84 110L94 104L106 108L112 104L120 114L128 112L134 124L140 140Z';
  const sx = (b.hands.L[0] + b.hands.R[0]) / 2, sy = (b.hands.L[1] + b.hands.R[1]) / 2;
  const id = 'mclip';
  const spiral = (ph, c, w) => stroke(Array.from({ length: 24 }, (_, i) => { const t = i / 23, a = ph + t * Math.PI * 4, r = 2 + t * 7; return `${i ? 'L' : 'M'}${r1(sx + 3 + t * 10 + Math.cos(a) * r)} ${r1(sy - 14 - t * 52)}`; }).join(''), w, c);
  return svg(defsUG([[0, '#0c3040'], [0.55, '#2a7a7a'], [1, '#b8e0a0']]), [
    rect('url(#sky)'), ...[156, 170, 184, 198].map((x, i) => pine(x, 100, 34 + (i % 2) * 14, '#103a2a')), oak(R, 146, 100, 30, '#103a2a'), ...[4, 16].map((x, i) => pine(x, 100, 30 + i * 8, '#103a2a')),
    ground(100, '#1a6a8a'), waves(R, 14, 0, 200, 104, 138, '#c8f4ff', 0.5),
    pool('sp', sx + 10, sy - 36, 30, '#b0ffb0', 0.55),
    `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(hip + u * 0.3 + 10)}"/></clipPath>`,
    path(rock, '#2c5458'), stroke('M54 124L60 114L68 116L74 106L84 110L94 104L106 108L112 104L120 114L128 112L134 124', 1, '#bff0e0', 'opacity=".7"'), stroke('M74 106L80 126M106 108L102 130M120 114L124 134', 0.6, '#1a3a3e'),
    g('filter="url(#rim)"', [path(hair, SIL), path(tail + fluke, SIL), `<g clip-path="url(#${id})">${fig(b)}</g>`]),
    stroke(`M${r1(hx + u * 0.6)} ${r1(hip + u * 0.6)}l${r1(u * 0.5)} ${r1(u * 0.4)}M${r1(hx + u * 1.2)} ${r1(hip + u * 1.4)}l${r1(u * 0.5)} ${r1(u * 0.4)}M${r1(hx + u * 1.7)} ${r1(hip + u * 2.3)}l${r1(u * 0.5)} ${r1(u * 0.2)}M${r1(hx + u * 1.8)} ${r1(hip + u * 3.1)}l${r1(u * 0.4)} 0`, 0.5, '#6ad8c0', 'opacity=".7"'),
    spiral(0, '#7aff8a', 1.3), spiral(Math.PI, '#7ad8ff', 1.3),
    ...Array.from({ length: 5 }, (_, i) => leaf(sx + 6 + i * 2.4 + Math.cos(i * 2.1) * 5, sy - 22 - i * 9, 6, -40 + i * 50, '#9aff7a')).join(''),
    circ(sx, sy - 2, 7, '#c8ffb0', 'opacity=".55" filter="url(#glow)"'),
    path(`M${r1(sx)} ${r1(sy - 1)}q-1 -6 0 -11`, 'none', 'stroke="#d8ffb0" stroke-width="1.4"'), leaf(sx, sy - 10, 7, -150, '#d8ffb0'), leaf(sx, sy - 10, 7, -30, '#d8ffb0'),
    path(`M${r1(sx - u * 0.8)} ${r1(sy - 1)}Q${r1(sx)} ${r1(sy + u * 0.7)} ${r1(sx + u * 0.8)} ${r1(sy - 1)}Z`, SIL),
    stroke('M50 132Q90 126 140 132', 1, '#c8f4ff', 'opacity=".6"'),
    sparkles(R, 10, 50, 10, 160, 90, '#e8ffd0', 1.5), specks(R, 20, 0, 10, 200, 100, '#c8ffe0', 0.3, 1, 0.7),
  ]);
}

/** UG enchantment 4: a great stag wading across a forest river, wrapped in a lasting aura where a ribbon of blue water and a ribbon of green leaves spiral around its body. */
export function eug4() {
  const R = rng(99524);
  const ribbon = (ph, c) => stroke(Array.from({ length: 30 }, (_, i) => { const t = i / 29, a = ph + t * Math.PI * 3; return `${i ? 'L' : 'M'}${r1(60 + t * 80)} ${r1(76 + Math.sin(a) * 18)}`; }).join(''), 2, c, 'opacity=".9"');
  return svg(defsUG([[0, '#0c2238'], [0.5, '#1e5a60'], [1, '#b0d890']]), [
    rect('url(#sky)'), ridge(R, 82, 4, 5, '#1a4a44'),
    ...[6, 20, 34, 48, 152, 166, 180, 194].map((x, i) => pine(x, 100, 34 + (i % 3) * 10, '#0e2a24')),
    path('M-6 100Q100 92 206 100V146H-6Z', '#2a6a9a'), path('M60 100Q100 96 140 100L170 146H30Z', '#4a9ac8', 'opacity=".5"'),
    pool('au', 100, 80, 52, '#9affc0', 0.55),
    ribbon(0, '#6ad8ff'), ribbon(Math.PI, '#7aff7a'),
    g('filter="url(#rim)"', [deer(96, 114, 1.25, true)]),
    path('M60 112Q100 106 140 112V118H60Z', '#3a8ac0'), stroke('M56 112Q100 104 144 112', 1, '#d8f4ff', 'opacity=".8"'),
    ribbon(Math.PI * 0.5, '#6ad8ff'),
    ...Array.from({ length: 9 }, (_, i) => leaf(64 + i * 9, 76 + Math.sin(Math.PI + i * 1.05) * 18, 5, i * 40, '#b0ff8a')).join(''),
    glowGlyph(170, 24, 8, '#e0ffd0', 6),
    waves(R, 14, 10, 190, 116, 140, '#d8f4ff', 0.5), sparkles(R, 12, 40, 20, 160, 100, '#e0ffd0', 1.5),
  ]);
}

/** UG enchantment 5: evolving life climbing out of the sea onto a forest shore, a fish leaping from the waves, a frog on the bank, a lizard on a rock and a bird taking wing, in a rising line beneath a turning blue-green spiral sigil. */
export function eug5() {
  const R = rng(99525);
  return svg(defsUG([[0, '#0a2a44'], [0.5, '#2a7a8a'], [1, '#d0e8a0']]), [
    rect('url(#sky)'), pool('sig', 100, 30, 46, '#b0ffd0', 0.5), glowGlyph(100, 30, 20, '#d8ffe8', 10),
    stroke(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * Math.PI * 5; return `${i ? 'L' : 'M'}${r1(100 + Math.cos(a) * t * 14)} ${r1(30 + Math.sin(a) * t * 14)}`; }).join(''), 1.2, '#7aff9a'),
    ...[150, 164, 178, 192].map((x, i) => pine(x, 100 - i * 4, 30 + i * 6, '#0e3a2a')), oak(R, 134, 102, 26, '#0e3a2a'),
    path('M-6 146V112Q30 108 60 114Q100 120 120 104Q150 92 206 86V146Z', '#1e4a30'),
    path('M-6 146V116Q30 112 50 122Q64 132 56 146Z', '#2a7ab0'), waves(R, 10, 0, 46, 120, 140, '#d8f4ff', 0.6),
    path('M92 108Q98 100 116 101Q126 103 126 110Z', '#3a6a52'), stroke('M94 104Q104 100 118 101', 0.8, '#c8ffd0', 'opacity=".6"'),
    stroke('M24 108Q50 96 66 108Q90 92 110 100Q136 80 160 58', 1, '#c8ffe0', 'opacity=".5" stroke-dasharray="2 3"'),
    g('filter="url(#rim)"', [`<g transform="translate(24 106) rotate(-35) scale(1.5)">${solid(fishD())}</g>`, frog(62, 117, 1.15), lizard(106, 100, 1.05), bird(162, 58, 1.0)]),
    `<g transform="translate(24 106) rotate(-35) scale(1.5)">${eye(7, -1.5, 0.9, '#ffe04a')}</g>`, frogLines(62, 117, 1.15, '#7ab090'),
    ...[[24, 106], [66, 108], [108, 98], [162, 56]].map(([x, y], i) => circ(x, y, 11, i % 2 ? '#9aff7a' : '#6ac8ff', 'opacity=".22" filter="url(#glow)"')),
    stroke('M14 118q4 -6 8 -2M28 118q4 -5 8 -1', 0.8, '#e8fbff', 'opacity=".8"'), circ(18, 112, 0.9, '#e8fbff'), circ(30, 110, 0.8, '#e8fbff'), circ(12, 108, 0.7, '#e8fbff'),
    sparkles(R, 12, 20, 40, 190, 110, '#e8ffd0', 1.5), specks(R, 20, 0, 0, 200, 110, '#c8ffe0', 0.3, 1, 0.7),
  ]);
}

/** UG enchantment 6: a giant sea turtle swimming through a glowing blue sea with a whole forested island on its shell, a wide green rune ring shining in the water beneath it and a tiny boat alongside. */
export function eug6() {
  const R = rng(99526);
  const tx = 86, ty = 102, s = 1.55;
  return svg(defsUG([[0, '#0c3050'], [0.5, '#2a7aa0'], [1, '#c8ecb0']]), [
    rect('url(#sky)'), path(cloud(40, 30, 30) + cloud(170, 22, 26), '#e8fbff', 'opacity=".5"'),
    ground(96, '#1e6a9a'), pool('rg', tx, 112, 80, '#8affb0', 0.4), glowFlat(tx, 114, 74, 0.2, '#b0ffb0', 14),
    g('filter="url(#rim)"', [turtle(tx, ty, s), ...[[-24, 46], [-12, 50], [0, 51], [12, 50], [24, 46], [-34, 40], [32, 38]].map(([dx, dy], i) => i % 3 === 1 ? oak(R, tx + dx * 1.1, ty - dy, 14 + (i % 2) * 4, SIL) : pine(tx + dx * 1.1, ty - dy + 2, 16 + (i % 3) * 5, SIL)),
      ship(22, 96, 0.34, -4)]),
    path(`M${tx - 66} ${ty - 2}Q${tx} ${ty + 6} ${tx + 64} ${ty - 6}V${ty + 4}Q${tx} ${ty + 16} ${tx - 66} ${ty + 6}Z`, '#2a7ab0', 'opacity=".55"'),
    stroke(`M${tx - 70} ${ty}Q${tx} ${ty + 8} ${tx + 66} ${ty - 4}`, 1.2, '#d8f8ff', 'opacity=".8"'),
    path(`M${tx + 96} ${ty - 4}q8 10 4 22`, 'none', 'stroke="#c8f4ff" stroke-width="1" opacity=".7"'),
    eye(tx + 58 * s, ty - 13 * s, 1.3, '#ffe04a'),
    waves(R, 20, 0, 200, 104, 140, '#d8f8ff', 0.5), bubbles(R, 10, 40, 110, 160, 138, '#d8f8ff'),
    sparkles(R, 12, 30, 20, 180, 80, '#e8ffd0', 1.6),
  ]);
}

/** UG enchantment 8+: a world tree rising out of the open ocean to the clouds, its roots spreading across the sea, waterfalls pouring from its glowing green crown, a whale breaching at its foot and tiny ships below. */
export function eug8() {
  const R = rng(99528);
  const trunk = 'M90 104Q94 70 92 40L108 40Q106 70 112 104Z' + taper([[96, 46, 6], [74, 30, 4], [52, 26, 2]]) + taper([[104, 46, 6], [128, 30, 4], [150, 24, 2]]) + taper([[98, 40, 5], [92, 20, 3], [86, 10, 1.6]]);
  const roots = taper([[92, 102, 6], [70, 110, 4], [40, 110, 2], [16, 116, 1]]) + taper([[108, 102, 6], [134, 110, 4], [164, 108, 2], [190, 114, 1]]) + taper([[96, 104, 5], [84, 120, 3], [70, 132, 1.4]]) + taper([[104, 104, 5], [118, 122, 3], [134, 134, 1.4]]);
  const crown = [[100, 22, 36], [62, 28, 22], [140, 26, 22], [80, 14, 22], [122, 12, 22], [100, 2, 20]];
  const whale = 'M164 106Q168 94 172 86Q162 84 150 72Q166 74 174 80Q184 70 198 66Q190 80 178 88Q176 98 178 106Z';
  return svg(defsUG([[0, '#081e3a'], [0.5, '#2a6a8a'], [1, '#d8f0b0']], [lin('fallw', [[0, '#e8fbff', 0.9], [1, '#7ad8ff', 0.2]])]), [
    rect('url(#sky)'), pool('cr', 100, 20, 100, '#b0ffa0', 0.5), rays(100, 20, 30, 140, 30, '#e0ffc0', 1, 0.3),
    ...crown.map(([x, y, r]) => circ(x, y, r, '#3aa04a', 'opacity=".9"')).join(''), ...crown.map(([x, y, r]) => circ(x - r * 0.2, y - r * 0.2, r * 0.6, '#8ae070', 'opacity=".6"')).join(''),
    ground(102, '#1e5a8a'), pool('sea', 100, 108, 100, '#6ae0ff', 0.35),
    ...[[56, 40], [146, 38], [78, 46]].map(([x, y]) => path(`M${x - 3} ${y}h6V104h-6Z`, 'url(#fallw)')),
    glowFlat(100, 104, 92, 0.16, '#b8ffd0', 18),
    g('filter="url(#rim)"', [path(trunk + roots, SIL), path(whale, SIL), ship(34, 126, 0.28, -6), ship(160, 130, 0.26, 8), ship(60, 136, 0.22, 0)]),
    ...crown.slice(1).map(([x, y, r]) => circ(x, y + r * 0.5, r * 0.5, '#2a7a3a', 'opacity=".6"')).join(''),
    specks(R, 40, 40, -4, 160, 50, '#e8ff9a', 0.4, 1.2, 0.9), stroke('M156 106q16 -4 30 0', 1, '#e8fbff', 'opacity=".8"'),
    path(cloud(160, 110, 10), '#e8fbff', 'opacity=".6"'),
    waves(R, 24, 0, 200, 106, 140, '#d8f8ff', 0.5), sparkles(R, 14, 0, 0, 200, 90, '#f0ffd0', 2),
  ]);
}

/* ------------------------------------------------------------------ blue-red */

/** UR enchantment 1: a young hooded apprentice cupping a tiny orb in one palm, a red flame burning at its heart and blue sparks of lightning crackling around it. */
export function eur1() {
  const R = rng(99541);
  const s = robed(84, 128, 74, { armR: [0.9, 0.5, 1.8, -0.1], armL: [0.3, 1.2, 0.5, 2.4] }, 1);
  const [ox, oy] = [s.b.hands.R[0] + 1, s.b.hands.R[1] - 7];
  return svg(defsUR([[0, '#0a0e2e'], [0.6, '#2a2058'], [1, '#6a3048']]), [
    rect('url(#sky)'), ...[150, 176].map((x) => path(`M${x - 10} 128V20h20v108Z`, '#1a1840')).join(''), stroke('M140 44h20M140 70h20M140 96h20M166 44h20M166 70h20M166 96h20', 1, '#0e0c28'),
    ground(128, '#140e24'), pool('o', ox, oy, 40, '#ff7a3a', 0.5), pool('o2', ox, oy, 22, '#6ac8ff', 0.6),
    g('filter="url(#rim)"', [s.svg]),
    circ(ox, oy, 6, '#2a4a9a', 'opacity=".55"'), circ(ox, oy, 6, 'none', 'stroke="#bfe4ff" stroke-width=".8"'),
    path(flame(ox, oy + 3, 2.6, 7, 0.2), 'url(#fire)'),
    zap(bolt(ox - 7, oy - 2, ox - 14, oy - 10, 99551, 4, 2), 0.6, '#6ac8ff', '#e8f6ff'), zap(bolt(ox + 6, oy - 3, ox + 13, oy - 11, 99552, 4, 2), 0.6, '#6ac8ff', '#e8f6ff'), zap(bolt(ox + 6, oy + 2, ox + 14, oy + 4, 99553, 3, 2), 0.6, '#6ac8ff', '#e8f6ff'),
    sparkles(R, 8, ox - 18, oy - 18, ox + 18, oy + 12, '#ffd8a0', 1.2), specks(R, 18, 20, 10, 140, 120, '#9ac8ff', 0.3, 0.8, 0.6),
  ]);
}

/** UR enchantment 2: a goblin tinkerer cranking a small coil machine at a workbench, blue lightning arcing between its copper prongs and a red flame jetting from its vent. */
export function eur2() {
  const R = rng(99542);
  const b = biped({ x: 66, ground: 124, h: 48, build: 0.9, stance: 0.9, armR: [1.0, 0.4, 2.1, 0.5], armL: [-0.6, 0.7, -1.7, 0.8] });
  const u = b.unit, [hx, hy] = b.head;
  const ears = `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.2)}L${r1(hx - u * 2.0)} ${r1(hy - u * 0.9)}L${r1(hx - u * 0.6)} ${r1(hy + u * 0.4)}ZM${r1(hx + u * 0.6)} ${r1(hy - u * 0.2)}L${r1(hx + u * 2.0)} ${r1(hy - u * 0.9)}L${r1(hx + u * 0.6)} ${r1(hy + u * 0.4)}Z`;
  const nose = `M${r1(hx + u * 0.6)} ${r1(hy - u * 0.1)}L${r1(hx + u * 1.5)} ${r1(hy + u * 0.4)}L${r1(hx + u * 0.5)} ${r1(hy + u * 0.4)}Z`;
  const mach = 'M100 104V84h26v20ZM104 84V64h4v20ZM118 84V64h4v20ZM126 92h8v4h-8ZM96 96h4v4h-4Z' + 'M82 104h64v4H82ZM86 108v16h4v-16ZM138 108v16h4v-16Z';
  return svg(defsUR([[0, '#140c22'], [0.55, '#3a2040'], [1, '#7a3a2a']]), [
    rect('url(#sky)'), path('M150 124V60h40v64Z', '#2a1a20'), pool('forge', 170, 104, 40, '#ff6a2a', 0.6), path('M156 124V96a14 14 0 0 1 28 0V124Z', '#ff8a3a', 'opacity=".75"'),
    path('M10 20h50v4H10ZM14 24l6 10h-12ZM40 24v10', '#2a1a28'), ground(124, '#1a1018'),
    pool('arc', 113, 60, 30, '#6ac8ff', 0.6),
    g('filter="url(#rim)"', [path(mach, SIL), fig(b), path(ears + nose, SIL), stroke(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1])}L100 94`, 1.4)]),
    circ(106, 63, 2, '#bfe4ff'), circ(120, 63, 2, '#bfe4ff'),
    zap(bolt(106, 62, 120, 62, 99561, 5, 4), 0.9, '#6ac8ff', '#f4faff'), zap(bolt(106, 62, 112, 46, 99562, 4, 3), 0.6, '#6ac8ff', '#f4faff'), zap(bolt(120, 62, 128, 48, 99563, 4, 3), 0.6, '#6ac8ff', '#f4faff'),
    `<g transform="translate(134 94) rotate(90)">${path(flame(0, 0, 3.4, 16, 0), 'url(#fire)')}</g>`, circ(146, 94, 6, '#ff7a2a', 'opacity=".4" filter="url(#glow)"'),
    path('M106 88h16v10h-16Z', '#ffb060', 'opacity=".5"'), eye(hx + u * 0.3, hy - u * 0.1, u * 0.14, '#ffe04a'),
    sparkles(R, 10, 90, 40, 150, 90, '#bfe4ff', 1.4), specks(R, 16, 130, 60, 200, 120, '#ffb060', 0.3, 0.9, 0.8),
  ]);
}

/** UR enchantment 3: a mage standing on a sea cliff with arms flung wide inside a lasting elemental ward, a ring of crackling blue lightning and a ring of red fire circling him as storm waves crash against the rocks below. */
export function eur3() {
  const R = rng(99543);
  const m = biped({ x: 100, ground: 104, h: 54, build: 1.0, stance: 1.0, armL: [1.1, -0.5, 2.3, -1.3], armR: [1.1, -0.5, 2.3, -1.3] });
  const u = m.unit, [hx, hy] = m.head, cy = m.waistY - 2;
  const crack = (from, to, seed) => { const Q = rng(seed); const n = 14; return Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n, j = i % 2 ? between(Q, 0.6, 1.8) : between(Q, -1.8, -0.6); return `${i ? 'L' : 'M'}${r1(100 + Math.cos(a) * (46 + j))} ${r1(cy + Math.sin(a) * (16 + j * 0.4))}`; }).join(''); };
  const ell = (from, to) => `M${r1(100 + Math.cos(from) * 46)} ${r1(cy + Math.sin(from) * 16)}A46 16 0 0 ${to > from ? 1 : 0} ${r1(100 + Math.cos(to) * 46)} ${r1(cy + Math.sin(to) * 16)}`;
  const fireRing = (from, to) => `<g transform="rotate(-12 100 ${r1(cy + 10)})"><path d="M${r1(100 + Math.cos(from) * 40)} ${r1(cy + 10 + Math.sin(from) * 12)}A40 12 0 0 1 ${r1(100 + Math.cos(to) * 40)} ${r1(cy + 10 + Math.sin(to) * 12)}" fill="none" stroke="#ff7a2a" stroke-width="5" opacity=".5" filter="url(#glow)"/><path d="M${r1(100 + Math.cos(from) * 40)} ${r1(cy + 10 + Math.sin(from) * 12)}A40 12 0 0 1 ${r1(100 + Math.cos(to) * 40)} ${r1(cy + 10 + Math.sin(to) * 12)}" fill="none" stroke="url(#fire)" stroke-width="2.4"/></g>`;
  const boltRing = (from, to, seed) => `<g transform="rotate(10 100 ${r1(cy)})">${stroke(ell(from, to), 4, '#6ac8ff', 'opacity=".35" filter="url(#glow)"')}${stroke(ell(from, to), 0.6, '#bfe4ff', 'opacity=".7"')}${stroke(crack(from, to, seed), 0.9, '#f4faff')}</g>`;
  const cliff = 'M58 146L62 120L70 108Q86 102 100 104Q118 102 132 108L140 122L146 146Z';
  return svg(defsUR([[0, '#081030'], [0.5, '#2a3a7a'], [1, '#c8603a']]), [
    rect('url(#sky)'), path(cloud(20, 18, 34) + cloud(180, 14, 36), '#141a3a'),
    zap(bolt(14, 20, 30, 80, 99571, 6, 6), 1, '#6ac8ff', '#f4faff'), zap(bolt(186, 18, 172, 72, 99572, 6, 6), 1, '#6ac8ff', '#f4faff'),
    ground(114, '#123a6a'),
    pool('back', 100, hy + 20, 60, '#ffc890', 0.55), pool('ward2', 100, cy, 40, '#6ac8ff', 0.4),
    fireRing(Math.PI, Math.PI * 2), boltRing(Math.PI, Math.PI * 2, 99573),
    g('filter="url(#rim)"', [path(cliff, SIL), fig(m)]),
    fireRing(0, Math.PI), boltRing(0, Math.PI, 99574),
    wave(-6, 58, 126, 24, '#1e5a9a'), wave(206, 142, 128, 22, '#1e5a9a'),
    stroke('M-6 126C10 126 20 103 38 102C46 102 50 106 46 110', 1.2, '#e8f4ff', 'opacity=".9"'), stroke('M206 128C190 128 180 106 162 106C154 106 150 110 154 114', 1.2, '#e8f4ff', 'opacity=".9"'),
    ...[[50, 104], [56, 98], [60, 108], [148, 108], [144, 100], [140, 112]].map(([x, y], i) => circ(x, y, 1 + (i % 3) * 0.5, '#e8f4ff', 'opacity=".85"')).join(''),
    path('M50 112q4 -10 10 -12M150 114q-4 -10 -10 -12', 'none', 'stroke="#e8f4ff" stroke-width="1.6" stroke-linecap="round" opacity=".7"'),
    path('M-6 146V130Q30 124 60 134Q100 128 140 134Q170 124 206 130V146Z', '#163e72'), waves(R, 18, 0, 200, 130, 142, '#c8e4ff', 0.6),
    path(flames(R, 5, 66, 134, cy + 22, 3, 7, 1.4, 2.2), 'url(#fire)', 'opacity=".9"'),
    sparkles(R, 12, 50, 20, 150, 100, '#ffd8a0', 1.5), specks(R, 20, 0, 0, 200, 100, '#bfe4ff', 0.3, 0.9, 0.7),
  ]);
}

/** UR enchantment 4: a hulking storm elemental striding out of the clouds over a coastal village, blue lightning crackling through its body and a crown of red fire blazing on its head. */
export function eur4() {
  const R = rng(99544);
  const e = biped({ x: 104, ground: 114, h: 88, build: 1.5, stance: 1.0, armL: [0.9, 1.0, 1.3, 2.2], armR: [1.2, 0.2, 2.2, -0.6] });
  const u = e.unit, [hx, hy] = e.head;
  return svg(defsUR([[0, '#0a0e30'], [0.45, '#2a3070'], [1, '#d0603a']]), [
    rect('url(#sky)'), path(cloud(30, 20, 40) + cloud(170, 16, 44) + cloud(100, 4, 40), '#1a1e44'),
    pool('el', hx, hy + 20, 70, '#6ac8ff', 0.35), ridge(R, 104, 4, 5, '#3a3060'),
    path(cloud(60, 110, 30) + cloud(150, 112, 32), '#3a4a7a', 'opacity=".8"'),
    g('filter="url(#rim)"', [fig(e)]),
    zap(bolt(hx, hy + u, hx - u * 0.6, e.hipY, 99581, 5, 4), 0.8, '#6ac8ff', '#e8f6ff'), zap(bolt(hx + u, e.shoulderY + 2, e.hands.R[0], e.hands.R[1], 99582, 5, 3), 0.7, '#6ac8ff', '#e8f6ff'),
    zap(bolt(hx - u, e.shoulderY + 2, e.hands.L[0], e.hands.L[1], 99583, 5, 3), 0.7, '#6ac8ff', '#e8f6ff'), zap(bolt(hx - u * 0.4, e.hipY, hx - u * 1.2, 112, 99584, 4, 3), 0.6, '#6ac8ff', '#e8f6ff'),
    zap(bolt(e.hands.R[0] + 2, e.hands.R[1] - 2, 186, 20, 99585, 6, 5), 1, '#6ac8ff', '#f4faff'),
    path(flames(R, 7, hx - u * 0.8, hx + u * 0.8, hy - u * 0.5, 6, 12, 2, 3.4), 'url(#fire)'), circ(hx, hy - u, u * 1.6, '#ff7a2a', 'opacity=".4" filter="url(#glow)"'),
    eye(hx - u * 0.25, hy, u * 0.12, '#ffd04a'), eye(hx + u * 0.25, hy, u * 0.12, '#ffd04a'),
    ground(118, '#0e2a50'), waves(R, 12, 0, 200, 120, 140, '#c8e4ff', 0.5),
    g('filter="url(#rim)"', [path('M-6 146V128h10v-6h8v6h10v-8l5 -5 5 5v8h12v-6h8v6h10V146Z', SIL), path('M140 146V130h12v-6h8v6h10v-10l5 -5 5 5v10h12v-4h10V146Z', SIL)]),
    path('M8 132h2v2h-2ZM30 130h2v2h-2ZM156 134h2v2h-2ZM178 130h2v2h-2Z', '#ffc860'),
    sparkles(R, 10, 20, 20, 180, 100, '#ffd8a0', 1.4),
  ]);
}

/** UR enchantment 5: a wizard's tower on a sea crag crowned by a spinning burning rune, blue lightning striking the rune again and again while a tiny mage at the top lifts her staff into the storm. */
export function eur5() {
  const R = rng(99545);
  const tower = 'M88 112V50l-4 -4h32l-4 4V112ZM80 46h40v-6H80ZM84 40V34h4v6h6v-6h4v6h4v-6h4v6h6v-6h4v6Z';
  const m = biped({ x: 100, ground: 34, h: 14, robe: 1, armR: [0.5, -1.0, 0.6, -2.2], armL: [0.4, 1.0, 0.6, 2.0] });
  const [sx, sy] = m.hands.R;
  return svg(defsUR([[0, '#060a26'], [0.5, '#22306a'], [1, '#b05030']]), [
    rect('url(#sky)'), path(cloud(30, 10, 46) + cloud(170, 8, 48) + cloud(100, -6, 40), '#141838'),
    pool('rn', 100, 16, 40, '#ff7a2a', 0.6), glowGlyph(100, 14, 13, '#ffb060', 8), circ(100, 14, 4, 'url(#fire)'),
    zap(bolt(20, 4, 92, 12, 99591, 7, 6), 1.2, '#6ac8ff', '#f4faff'), zap(bolt(184, 0, 110, 12, 99592, 7, 6), 1.2, '#6ac8ff', '#f4faff'), zap(bolt(60, -4, 98, 6, 99593, 5, 4), 0.9, '#6ac8ff', '#f4faff'),
    zap(`M${r1(sx)} ${r1(sy - 1)}L100 22`, 0.7, '#ffb060', '#fff0c0'),
    ground(116, '#0e2c56'), waves(R, 20, 0, 200, 118, 140, '#c8e4ff', 0.6),
    pool('tw', 100, 80, 46, '#6ac8ff', 0.25),
    g('filter="url(#rim)"', [path('M50 146L64 112Q80 104 100 106Q122 104 136 114L150 146Z', SIL), path(tower, SIL), fig(m), stroke(`M${r1(sx)} ${r1(sy - 2)}V${r1(sy + 14)}`, 0.9)]),
    path('M98 60h4v7h-4ZM98 80h4v7h-4ZM98 98h4v6h-4Z', '#ffb060'),
    path(cloud(56, 118, 12) + cloud(146, 118, 12), '#e8f4ff', 'opacity=".75"'),
    sparkles(R, 12, 60, 0, 140, 40, '#ffd8a0', 1.6), specks(R, 24, 0, 40, 200, 110, '#bfe4ff', 0.3, 0.9, 0.7),
  ]);
}

/** UR enchantment 6: a vast burning rune circle hanging in a black storm over the sea, raining fireballs and blue lightning down on a fleet of ships as waves surge around them. */
export function eur6() {
  const R = rng(99546);
  const meteors = [[40, 70], [76, 88], [140, 80], [168, 64], [112, 96]];
  return svg(defsUR([[0, '#060820'], [0.45, '#2a2a60'], [1, '#c0502e']]), [
    rect('url(#sky)'), path(cloud(20, 30, 40) + cloud(180, 26, 44) + cloud(100, 40, 36), '#1a1a3a', 'opacity=".9"'),
    pool('rc', 100, 28, 80, '#ff6a2a', 0.55), glowFlat(100, 28, 76, 0.32, '#ffb060', 16), flatGlyph(100, 28, 50, 0.32, '#ffe0a0', 10), circ(100, 28, 7, 'url(#fire)', 'filter="url(#glow)"'),
    ...meteors.map(([x, y]) => beam(100 + (x - 100) * 0.4, 32, x, y, 1, 3, '#ffb060', 0.5)), ...meteors.map(([x, y]) => fireball(x, y, 2.6)),
    zap(bolt(70, 34, 30, 112, 99601, 7, 6), 1.1, '#6ac8ff', '#f4faff'), zap(bolt(132, 34, 176, 108, 99602, 7, 6), 1.1, '#6ac8ff', '#f4faff'), zap(bolt(100, 36, 104, 104, 99603, 6, 5), 0.9, '#6ac8ff', '#f4faff'),
    ground(110, '#0e2c56'), pool('sea', 100, 120, 90, '#ff7a3a', 0.25),
    g('filter="url(#rim)"', [ship(34, 116, 0.6, -8), ship(100, 112, 0.52, 4), ship(172, 118, 0.62, 10), ship(66, 128, 0.42, -4), ship(136, 130, 0.46, 6)]),
    path(flames(R, 4, 28, 40, 112, 6, 12, 2, 3) + flames(R, 4, 168, 180, 112, 6, 12, 2, 3), 'url(#fire)'),
    waves(R, 26, 0, 200, 114, 140, '#c8e4ff', 0.55), path(cloud(30, 126, 10) + cloud(178, 128, 10) + cloud(104, 122, 10), '#e8f4ff', 'opacity=".6"'),
    specks(R, 30, 0, 30, 200, 110, '#ffd8a0', 0.3, 1, 0.8),
  ]);
}

/** UR enchantment 7: a colossal storm dragon wreathed in blue lightning and red flame looming over a burning harbor city, fire pouring from its jaws as a ring of storm runes turns behind it. */
export function eur7() {
  const R = rng(99547);
  return svg(defsUR([[0, '#060826'], [0.45, '#2a2a6a'], [0.8, '#a04030'], [1, '#f08a3a']]), [
    rect('url(#sky)'), pool('ring', 100, 52, 90, '#6ac8ff', 0.4), glowGlyph(100, 52, 62, '#9ad8ff', 18), glyph(100, 52, 44, '#ffb060', 12),
    zap(bolt(0, 10, 40, 70, 99611, 7, 6), 1.2, '#6ac8ff', '#f4faff'), zap(bolt(200, 6, 166, 60, 99612, 7, 6), 1.2, '#6ac8ff', '#f4faff'),
    ridge(R, 104, 3, 6, '#3a1e30'),
    g('filter="url(#rim)"', [dragon(92, 94, 1.6)]),
    zap(bolt(44, 30, 18, 6, 99613, 5, 4), 0.9, '#6ac8ff', '#f4faff'), zap(bolt(150, 30, 182, 8, 99614, 5, 4), 0.9, '#6ac8ff', '#f4faff'), zap(bolt(90, 70, 70, 96, 99615, 5, 4), 0.8, '#6ac8ff', '#f4faff'),
    beam(177, 59, 170, 114, 2, 12, 'url(#fire)', 0.85), circ(176, 114, 12, '#ff7a2a', 'opacity=".55" filter="url(#glow)"'),
    eye(92 + 40 * 1.6, 94 - 26 * 1.6, 1.6, '#ffd04a'),
    ground(116, '#0e2048'),
    g('filter="url(#rim)"', [path('M-6 146V122h8v-8l4 -6 4 6v8h10v-4h10v4h8v-10h8v10h12v-6l5 -5 5 5v6h12v-4h10v4h10v-8h8v8h12v-6h12v6h12v-10l4 -6 4 6v10h10v-4h12V146Z', SIL)]),
    path(flames(R, 10, 140, 200, 124, 6, 16, 2, 4), 'url(#fire)'), troop(R, 20, 80, 132, 5, '#1a1218'),
    path('M10 126h2v2h-2ZM46 124h2v2h-2ZM96 126h2v2h-2ZM130 124h2v2h-2Z', '#ffc860'),
    waves(R, 14, 0, 200, 134, 142, '#c8e4ff', 0.5), specks(R, 30, 0, 0, 200, 120, '#ffd8a0', 0.3, 1, 0.8),
  ]);
}
