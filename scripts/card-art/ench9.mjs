// Enchantments, part 9: three-color white-black-green, white-black-red, white-red-green, white-blue-black, white-blue-green and white-blue-red lasting magic, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, blade } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, glyph, rays, sparkles } from './spellkit.mjs';
import { horseRider } from './horse.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsWBG = (x = []) => base([[0, '#140a24'], [0.45, '#3a2a5a'], [0.75, '#4a6a3a'], [1, '#e8c870']], '#fff0c0', x);
const defsWBR = (x = []) => base([[0, '#12061e'], [0.45, '#4a1440'], [0.78, '#b0401e'], [1, '#f4d080']], '#ffe8c0', x);
const defsWRG = (x = []) => base([[0, '#5a1e0a'], [0.45, '#c0581e'], [0.75, '#f0a848'], [1, '#f8e8b0']], '#fff4c8', x);
const defsWUB = (x = []) => base([[0, '#06081a'], [0.45, '#2a2458'], [0.75, '#6a88c0'], [1, '#f0e4c0']], '#eef4ff', [lin('sea', [[0, '#3a5a9a'], [1, '#08102a']]), ...x]);
const defsWUG = (x = []) => base([[0, '#0a3050'], [0.45, '#3a8aa8'], [0.78, '#a8d8b8'], [1, '#f8f0c0']], '#f4fff0', [lin('sea', [[0, '#3a9ab0'], [1, '#062a3a']]), ...x]);
const defsWUR = (x = []) => base([[0, '#081840'], [0.45, '#3a5aa8'], [0.78, '#e0803a'], [1, '#f8e0a0']], '#fff4e0', [lin('sea', [[0, '#3a6aa8'], [1, '#081a3a']]), ...x]);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
/** A kneeling figure: upper body clipped at the hip, a forward thigh to a knee on the ground and a folded back shin. */
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const robed = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy, h, build: 0.95, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const gravestone = (x, gy, w, h) => `M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`;
const house = (x, y, s = 1) => `M${r1(x)} ${r1(y)}v${r1(-5 * s)}l${r1(3.5 * s)} ${r1(-3.5 * s)}l${r1(3.5 * s)} ${r1(3.5 * s)}v${r1(5 * s)}Z`;
const spire = (x, y, w, h) => `M${r1(x - w / 2)} ${r1(y)}V${r1(y - h * 0.7)}L${r1(x)} ${r1(y - h)}L${r1(x + w / 2)} ${r1(y - h * 0.7)}V${r1(y)}Z`;
const flat = (cx, cy, k, body) => `<g transform="translate(${cx} ${cy}) scale(1 ${k}) translate(${-cx} ${-cy})">${body}</g>`;
const glow = (d, w, color, op = 0.8) => stroke(d, w * 3, color, `opacity="${op * 0.5}" filter="url(#glow)"`) + stroke(d, w, color, `opacity="${op}"`);
/** A sun disc: glow, rays and a bright core. */
const sunDisc = (x, y, r, col = '#fff2b0') => pool(`sd${x}${y}`, x, y, r * 3, col, 0.7) + rays(x, y, r * 1.3, r * 2.4, 16, col, 1.2, 0.6) + circ(x, y, r, col) + circ(x, y, r * 0.6, '#ffffff');
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
const leaves = (R, n, x0, y0, x1, y1, s) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, Math.PI * 2))).join('');
/** A small tribal or soldier figure with a crested helm, a round shield and a spear, standing on y. */
const warrior = (x, y, h, v = 0) => { const k = h / 20, P = (d) => `<g transform="translate(${r1(x)} ${y}) scale(${r1(k)})">${d}</g>`; const spearUp = v % 2 === 0; return P(solid(taper([[-0.8, -9, 2.4], [-2, -4.5, 1.9], [-3, 0, 1.6]]) + taper([[0.8, -9, 2.4], [2, -4.5, 1.9], [3.2, 0, 1.6]]) + smooth([[-3, -9.5], [-3.6, -15], [-2, -16.6], [2, -16.6], [3.6, -15], [3, -9.5]]) + 'M0 -20.4a1.7 1.9 0 1 0 .01 0Z' + 'M-2.3 -18.2Q0 -22.6 2.3 -18.2Z' + taper([[-3, -15.5, 1.6], [-5, -13, 1.3], [-5.4, -11.5, 1.1]]) + 'M3 -12.5a3.2 3.2 0 1 0 .01 0Z') + (spearUp ? stroke('M-5.4 -4V-27', 0.8) + path('M-6.4 -26.6L-5.4 -30.4L-4.4 -26.6Z', SIL) : stroke('M-8 -10L-3 -26', 0.8) + path('M-3.8 -25.6L-2.4 -29.2L-2.2 -25.2Z', SIL))); };
/** A horse with its rider, facing right (the iwr3 cavalry shape); the rider's sword arm reaches up and forward. */
const rider = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + 'M24 -32l1 -5 3 4Z' + taper([[12, 2, 4], [22, 8, 3], [28, 6, 2.4]]) + taper([[8, 2, 4], [14, 12, 3], [22, 14, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.4], [-32, 12, 2.4]]) + taper([[-12, 2, 5], [-16, 12, 3.4], [-22, 16, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2], [-34, 6, 1]]) + taper([[0, -14, 5], [0, -26, 4.4], [-1, -31, 3]]) + 'M-4.6 -32V-38Q-1 -42 2.6 -38V-32Q-1 -30 -4.6 -32Z' + 'M-1 -40c-2 -4 -7 -4 -9 0c3 -1 6 -1 8 2Z' + taper([[0, -26, 2.2], [8, -32, 1.6], [12, -40, 1.2]]) + taper([[-1, -25, 2], [-4, -18, 1.6], [2, -14, 1.2]]) + blade(12, -40, -70, 20, 1.8) + 'M8 -41L16 -39', SIL)}</g>`;
/** A deer facing right, hooves on y = 0, in local units; `antler` adds a stag's rack. */
const deerD = (antler) => smooth([[-19, -28], [-12, -34], [4, -34], [13, -32], [17, -25], [12, -18], [-4, -17], [-15, -18], [-20, -23]]) +
  taper([[11, -28, 9], [17, -38, 6], [20, -45, 4.6]]) + smooth([[17, -48], [22, -50], [28, -47], [33, -44], [34, -41, 0], [29, -40], [22, -41], [18, -43]]) +
  'M19 -47Q12 -53 9 -51Q13 -46 18 -45ZM21 -48Q19 -56 23 -58Q25 -52 23 -47Z' + taper([[-19, -28, 3], [-23, -26, 2]]) +
  taper([[12, -22, 5], [14, -12, 2.8], [13, -4, 2], [14, 0, 1.8]]) + taper([[7, -21, 5], [5, -11, 2.8], [6, -4, 2], [6, 0, 1.8]]) +
  taper([[-14, -24, 8], [-9, -14, 3.4], [-13, -5, 2.2], [-12, 0, 1.8]]) + taper([[-9, -22, 7], [-4, -13, 3.2], [-7, -5, 2.2], [-6, 0, 1.8]]) +
  (antler ? taper([[21, -49, 1.8], [19, -58, 1.4], [13, -66, 1], [10, -72, 0.6]]) + taper([[19, -57, 1.1], [25, -63, 0.7]]) + taper([[15, -63, 1], [16, -71, 0.6]]) + taper([[23, -49, 1.8], [27, -58, 1.4], [33, -64, 1], [38, -68, 0.6]]) + taper([[27, -58, 1], [25, -66, 0.6]]) : '');
const deer = (x, y, s, antler, flip = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(deerD(antler), fill)}</g>`;
/** A running wolf facing right with pointed ears, a long muzzle and a narrow tail (the wolfP shape). */
const wolfP = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
/** A branching tree trunk rooted at (x, y): main trunk plus forked limbs, height h. */
const trunk = (x, y, h, k = 1) => taper([[x, y, 9 * k], [x + 1, y - h * 0.45, 6 * k], [x - 1, y - h * 0.75, 4 * k]]) + taper([[x, y - h * 0.42, 4.4 * k], [x - h * 0.3, y - h * 0.72, 2.6 * k], [x - h * 0.42, y - h * 0.86, 1.2 * k]]) + taper([[x + 1, y - h * 0.5, 4.4 * k], [x + h * 0.3, y - h * 0.76, 2.6 * k], [x + h * 0.46, y - h * 0.84, 1.2 * k]]) + taper([[x - 1, y - h * 0.72, 3 * k], [x - h * 0.1, y - h * 0.98, 1.2 * k]]) + taper([[x, y - h * 0.7, 2.6 * k], [x + h * 0.16, y - h * 0.96, 1 * k]]);
/** A ragged leafy canopy made of many small leaf clusters around (cx, cy). */
const canopy = (R, cx, cy, rx, ry, n, s) => Array.from({ length: n }, () => { const a = between(R, 0, Math.PI * 2), d = Math.sqrt(R()); return leaf(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, between(R, s * 0.6, s), between(R, 0, Math.PI * 2)); }).join('');
const torchFlame = (R, x, y, s = 1) => pool(`tf${r1(x)}${r1(y)}`, x, y - 4 * s, 16 * s, '#ffb04a', 0.75) + path(flames(R, 4, x - 2.4 * s, x + 2.4 * s, y, 5 * s, 11 * s, 2 * s, 3.4 * s), 'url(#fire)');

/* ------------------------------------------------------------------ white-black-green */

/** WBG enchantment 3: a hooded druid kneels at a fresh grave and presses a glowing seed into the earth as a green sapling sprouts from the mound under a beam of gold light, violet spirit-mist curling up from the gravestone behind. */
export function ewbg3() {
  const R = rng(99301);
  const k = kneelR(62, 122, 50, 1, { armR: [0.9, 0.8, 2.1, 1.9], armL: [-0.4, 1.0, -1.4, 2.0] });
  const sx = 112, gy = 122;
  return svg(defsWBG(), [
    rect('url(#sky)'), moon(168, 22, 7, '#efe2ff', 2), specks(R, 22, 0, 0, 200, 60, '#e8d8ff', 0.3, 0.8, 0.7),
    g('', Array.from({ length: 9 }, (_, i) => pine(i * 24 + 4, 106, between(R, 18, 30), '#1a2a1e'))), ridge(R, 104, 2, 6, '#1e2418'),
    ground(gy, '#1e1a28'),
    beam(sx + 20, -6, sx, gy - 6, 4, 18, '#fff2b0', 0.35), pool('gold', sx, gy - 14, 36, '#ffe8a0', 0.6),
    pool('vio', 150, 92, 44, '#a86aff', 0.6),
    path(cloud(150, 96, 20) + cloud(168, 80, 14), '#c8a0ff', 'opacity=".45" filter="url(#smoke)"'),
    path(`M${sx - 22} ${gy}Q${sx} ${gy - 9} ${sx + 22} ${gy}Z`, '#2a2030'),
    g('filter="url(#rim)"', [path(gravestone(150, gy, 20, 32) + gravestone(186, gy, 10, 14), SIL), k.svg, path(cowl(k.b, 1), SIL)]),
    stroke('M144 102h12M150 96v14', 1.3, '#c89aff', 'opacity=".8"'),
    path(taper([[sx, gy - 4, 2], [sx - 1, gy - 14, 1.5], [sx + 1, gy - 26, 0.8]]), '#4ac04a'),
    path(leaf(sx - 0.6, gy - 12, 9, Math.PI + 0.5) + leaf(sx, gy - 17, 10, -0.5) + leaf(sx + 0.6, gy - 23, 7, -2.2), '#8aff7a'),
    circ(k.b.hands.R[0] + 1, k.b.hands.R[1] + 1, 2.2, '#fff2b0'), circ(k.b.hands.R[0] + 1, k.b.hands.R[1] + 1, 6, '#ffe8a0', 'opacity=".45" filter="url(#glow)"'),
    sparkles(R, 8, sx - 20, 60, sx + 30, 116, '#fff2b0', 1.5), specks(R, 18, sx - 16, 90, sx + 16, 118, '#9aff8a', 0.3, 0.9), specks(R, 20, 130, 60, 190, 118, '#c08aff', 0.3, 1),
  ]);
}

/** WBG enchantment 4: a great sacred oak in leaf stands over a quiet graveyard, its golden-lit green crown above and its roots below ground wrapping glowing violet skulls in the crypt, the cycle of life and death joined in one tree. */
export function ewbg4() {
  const R = rng(99302);
  const gy = 86, tx = 100;
  const roots = [[[tx - 4, gy, 6], [tx - 20, gy + 14, 4], [tx - 44, gy + 20, 2.6], [tx - 66, gy + 34, 1.2]], [[tx + 4, gy, 6], [tx + 22, gy + 12, 4], [tx + 44, gy + 22, 2.6], [tx + 68, gy + 32, 1.2]], [[tx, gy, 6], [tx - 4, gy + 20, 4], [tx + 6, gy + 36, 2.4], [tx + 2, gy + 50, 1]], [[tx - 2, gy + 4, 4], [tx - 26, gy + 30, 3], [tx - 30, gy + 48, 1.2]], [[tx + 2, gy + 4, 4], [tx + 30, gy + 34, 3], [tx + 26, gy + 50, 1.2]]];
  const skulls = [[34, 118], [70, 132], [130, 134], [168, 118], [100, 138]];
  return svg(defsWBG([lin('crypt', [[0, '#3a1a50'], [1, '#12081c']])]), [
    rect('url(#sky)'), pool('sun', tx, 34, 70, '#fff0b0', 0.7), rays(tx, 34, 20, 100, 22, '#fff2b0', 1.2, 0.3),
    ridge(R, 80, 2, 6, '#2a3a26'),
    path(`M-6 ${gy}H206V146H-6Z`, 'url(#crypt)'), pool('cv', tx, 124, 86, '#a85aff', 0.6),
    stroke(`M-6 ${gy + 1}H206`, 1.2, '#8a5ab0'),
    ...skulls.map(([x, y]) => pool(`sk${x}`, x, y, 14, '#c890ff', 0.7) + path(skullD(x, y, 1.1), '#dccbe6') + sockets(x, y, 1.1, '#6a1aa8')),
    g('filter="url(#rim)"', [solid(roots.map((p) => taper(p)).join('') + trunk(tx, gy + 2, 76, 1.1) + gravestone(30, gy, 10, 15) + gravestone(48, gy, 8, 11) + gravestone(154, gy, 9, 13) + gravestone(172, gy, 11, 16) + `M18 ${gy}h2v-14h-2ZM12 ${gy - 10}h14v2H12Z`)]),
    ...roots.map((p) => glow(smooth(p.map(([x, y]) => [x, y]), false), 0.5, '#c890ff', 0.6)),
    path(canopy(R, tx, 26, 60, 24, 260, 10), '#245a24'), path(canopy(R, tx, 24, 52, 20, 180, 8), '#5ac04a'), path(canopy(R, tx, 18, 34, 12, 60, 6), '#ffe07a'),
    sparkles(R, 10, 40, 6, 160, 60, '#fffbe0', 1.6), specks(R, 30, 0, 96, 200, 140, '#c08aff', 0.3, 1.1), specks(R, 20, 40, 40, 160, 84, '#c8ff9a', 0.3, 0.8),
  ]);
}

/* ------------------------------------------------------------------ white-black-red */

/** WBR enchantment 3: a hooded zealot kneels in oath with a blazing sword held point-up before his face, a gold halo burning behind his head as violet shadow-smoke and red embers swirl around him. */
export function ewbr3() {
  const R = rng(99311);
  const k = kneelR(92, 122, 56, 1, { armR: [0.7, 0.9, 0.8, 0.3], armL: [-0.1, 1.1, -0.5, 0.5] });
  const [hx, hy] = k.b.head, [gx, gy0] = k.b.hands.R;
  const sx = gx + 1.5, sy = gy0 - 1;
  return svg(defsWBR(), [
    rect('url(#sky)'), path(cloud(30, 30, 30) + cloud(176, 24, 30), '#3a0e3a', 'opacity=".7" filter="url(#smoke)"'),
    pool('halo', hx, hy, 46, '#fff2b0', 0.65), rays(hx, hy, 14, 34, 20, '#fff2b0', 1, 0.5),
    `<circle cx="${r1(hx)}" cy="${r1(hy)}" r="11" fill="none" stroke="#ffe890" stroke-width="3" opacity=".6" filter="url(#glow)"/><circle cx="${r1(hx)}" cy="${r1(hy)}" r="11" fill="none" stroke="#fffbe8" stroke-width="1.2"/>`,
    ridge(R, 112, 2, 5, '#2a0e18'), ground(122, '#24101a'),
    path(cloud(36, 112, 26) + cloud(160, 114, 26), '#9a4aff', 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, 1), SIL), path(`M${r1(sx - 5)} ${r1(sy + 1)}h10v1.8h-10Z` + `M${r1(sx - 1)} ${r1(sy)}v8h2v-8Z`, SIL)]),
    path(blade(sx, sy, -90, 46, 5.4), 'url(#fire)', 'filter="url(#soft)" opacity=".85"'), path(blade(sx, sy, -90, 46, 3.2), '#fff6d0'),
    path(flames(R, 7, sx - 4, sx + 4, sy - 10, 6, 16, 2, 4), 'url(#fire)', 'opacity=".9"'), pool('tip', sx, sy - 46, 14, '#fff6c4', 0.8),
    specks(R, 46, 20, 20, 180, 120, '#ff9a40', 0.3, 1.2), specks(R, 24, 0, 80, 200, 124, '#c08aff', 0.3, 1), sparkles(R, 8, hx - 30, hy - 30, hx + 30, hy + 10, '#fff2b0', 1.5),
  ]);
}

/** WBR enchantment 4: a robed inquisitor thrusts a torch into a great bonfire of holy fire crowned by a golden sun-wheel, the violet smoke above it twisting into a grinning skull. */
export function ewbr4() {
  const R = rng(99312);
  const p = robed(56, 122, 58, { armR: [1.3, 0.7, 2.7, 1.0], armL: [0.3, 1.3, 0.4, 2.5] }, 1);
  const [hx, hy] = p.b.hands.R;
  const tx = hx + 12, ty = hy + 2, fx = 130, gy = 122;
  const logs = `M${fx - 28} ${gy}l10 -14h36l10 14ZM${fx - 30} ${gy - 8}l60 -6v3l-60 6ZM${fx - 28} ${gy - 16}l56 4v3l-56 -4Z`;
  return svg(defsWBR(), [
    rect('url(#sky)'), sunDisc(fx, 18, 5),
    `<g opacity=".7">${path(cloud(fx, 46, 34), '#7a2a9a', 'filter="url(#smoke)"')}</g>`,
    `<g transform="translate(${fx} 40)">${path(skullD(0, 0, 2.6), '#c890ff', 'opacity=".6" filter="url(#glow)"')}${path(skullD(0, 0, 2.6), '#b884f0', 'opacity=".75"')}${sockets(0, 0, 2.6, '#2a0a3a')}${path('M0 3l-2 4h4Z', '#2a0a3a')}${stroke('M-8 8v3M-3 8v3M3 8v3M8 8v3', 1.2, '#2a0a3a', 'opacity=".8"')}</g>`,
    ridge(R, 112, 2, 5, '#2a0e14'), ground(gy, '#2a1010'),
    pool('pyre', fx, gy - 30, 50, '#ff9a3a', 0.7),
    g('filter="url(#rim)"', [p.svg, stroke(`M${r1(hx - 4)} ${r1(hy + 4)}L${r1(tx)} ${r1(ty)}`, 2), path(logs, SIL), stroke(`M${fx} ${gy - 16}V${gy - 62}`, 2)]),
    `<g transform="translate(${fx} ${gy - 66})">${glyph(0, 0, 9, '#ffe890', 8)}${rays(0, 0, 3, 13, 8, '#ffe890', 1.2, 0.9)}${circ(0, 0, 3, '#fffbe8')}</g>`, pool('wheel', fx, gy - 66, 22, '#fff2b0', 0.6),
    path(flames(R, 12, fx - 26, fx + 26, gy - 10, 16, 40, 4, 8), 'url(#fire)'), path(flames(R, 6, fx - 14, fx + 14, gy - 12, 10, 22, 3, 5), '#fff2b0', 'opacity=".8"'),
    torchFlame(R, tx, ty, 1),
    specks(R, 50, 90, 20, 190, 120, '#ffb050', 0.3, 1.2), specks(R, 20, 100, 20, 170, 70, '#d8a8ff', 0.3, 1),
  ]);
}

/** WBR enchantment 5: a helmed crusader on his warhorse leads a holy war with a sword of white fire, a vast golden sun sigil blazing in a violet storm overhead as spear-and-shield warriors charge behind across the burning field. */
export function ewbr5() {
  const R = rng(99313);
  const X = 100, Y = 121;
  const hr = horseRider(X, Y, 0.95, { rider: true, lean: 0.3, arm: [6.4, -6.4, 12, -12.6] }), [hx, hy] = hr.hand;
  const a = (-70 * Math.PI) / 180, L = 28, [tx, ty] = [hx + Math.cos(a) * L, hy + Math.sin(a) * L];
  const back = [[8, 116, 13], [20, 114, 12], [32, 117, 14], [44, 113, 11], [56, 116, 13], [150, 116, 13], [164, 113, 11], [178, 117, 14], [192, 115, 12]];
  return svg(defsWBR(), [
    rect('url(#sky)'), path(cloud(30, 24, 36) + cloud(170, 22, 36) + cloud(100, 8, 30), '#3a0e40', 'opacity=".8" filter="url(#smoke)"'),
    zap(bolt(20, 0, 34, 54, 99313, 6, 6), 1.2, '#b060ff', '#f0d8ff'), zap(bolt(184, 0, 172, 50, 99314, 6, 6), 1.2, '#b060ff', '#f0d8ff'),
    pool('sig', 100, 34, 56, '#fff0b0', 0.75), glyph(100, 34, 26, '#ffe890', 12), rays(100, 34, 28, 44, 24, '#fff2b0', 1, 0.6), circ(100, 34, 8, '#fff6d0', 'filter="url(#soft)"'),
    beam(100, 40, X, Y - 36, 8, 30, '#fff2b0', 0.18),
    ridge(R, 104, 2, 5, '#2a0e14'), ground(114, '#2a1010'),
    path(flames(R, 14, 0, 200, 122, 6, 16, 3, 6), 'url(#fire)', 'opacity=".75"'),
    g('filter="url(#rim)"', [...back.map(([x, y, h], i) => warrior(x, y, h, i)), hr.svg, path(blade(hx, hy, -70, L, 2.2) + `M${r1(hx - 2.5)} ${r1(hy - 3.6)}L${r1(hx + 4.2)} ${r1(hy - 1.1)}L${r1(hx + 3.8)} ${r1(hy - 0.1)}L${r1(hx - 2.9)} ${r1(hy - 2.6)}Z`, SIL)]), hr.detail,
    glow(`M${r1(hx + Math.cos(a) * 4)} ${r1(hy + Math.sin(a) * 4)}L${r1(tx)} ${r1(ty)}`, 1.4, '#fff2c0', 0.95), path(flames(R, 5, tx - 4, tx + 4, ty + 6, 5, 12, 2, 3), 'url(#fire)'),
    path(cloud(60, 128, 26) + cloud(150, 130, 24), '#6a2a3a', 'opacity=".45" filter="url(#smoke)"'),
    specks(R, 40, 0, 50, 200, 130, '#ffb050', 0.3, 1.2), specks(R, 20, 0, 0, 200, 50, '#d8a8ff', 0.3, 1), sparkles(R, 8, 70, 10, 130, 60, '#fff2b0', 1.6),
  ]);
}

/* ------------------------------------------------------------------ white-red-green */

/** WRG enchantment 2: a lone tribal hunter with feathers in his hair lifts his spear to the rising sun, its tip catching fire, at the green edge of the forest. */
export function ewrg2() {
  const R = rng(99321);
  const b = biped({ x: 92, ground: 124, h: 56, build: 1.05, stance: 0.8, armR: [0.6, -1.2, 0.8, -2.6], armL: [0.6, 1.2, 1.0, 2.4] });
  const [hx, hy] = b.hands.R, [cx, cy] = b.head, u = b.unit;
  const sTop = hy - 36, sBot = hy + 18;
  const feathers = taper([[cx - u * 0.5, cy - u * 0.5, 1.8], [cx - u * 1.3, cy - u * 1.1, 1.6], [cx - u * 1.9, cy - u * 1.3, 0.4]]) + taper([[cx - u * 0.5, cy - u * 0.2, 1.6], [cx - u * 1.3, cy - u * 0.5, 1.4], [cx - u * 1.8, cy - u * 0.5, 0.4]]) + `M${r1(cx - u * 0.75)} ${r1(cy - u * 0.15)}h${r1(u * 1.5)}v${r1(u * 0.25)}h${r1(-u * 1.5)}Z`;
  return svg(defsWRG(), [
    rect('url(#sky)'), sunDisc(150, 34, 9),
    g('', Array.from({ length: 6 }, (_, i) => oak(R, i * 40 + 6, 110, between(R, 30, 44), '#2a4a1e'))), ridge(R, 108, 2, 6, '#2a4a1e'),
    ground(118, '#3a5a1e'), path('M-6 124Q100 116 206 124V146H-6Z', '#24401a'),
    path(leaves(R, 16, 0, 112, 200, 132, 6), '#6ac84a'),
    g('filter="url(#rim)"', [fig(b), solid(feathers), stroke(`M${r1(hx)} ${r1(sBot)}L${r1(hx)} ${r1(sTop)}`, 1.6), path(`M${r1(hx - 2)} ${r1(sTop)}L${r1(hx)} ${r1(sTop - 7)}L${r1(hx + 2)} ${r1(sTop)}Z`, SIL)]),
    torchFlame(R, hx, sTop - 4, 0.8),
    sparkles(R, 8, 110, 10, 190, 70, '#fff4c0', 1.6), specks(R, 24, 60, 20, 200, 110, '#ffb050', 0.3, 1),
  ]);
}

/** WRG enchantment 3: a great wolf on the hunt races across a sunlit meadow with a mane of red fire streaming from its back, a golden sun-ring blazing in the sky ahead of it and green woods behind. */
export function ewrg3() {
  const R = rng(99322);
  return svg(defsWRG(), [
    rect('url(#sky)'), sunDisc(158, 30, 8), glyph(158, 30, 20, '#fff2b0', 12),
    g('', Array.from({ length: 9 }, (_, i) => pine(i * 24 + 2, 98, between(R, 22, 34), '#2a4a1e'))), ridge(R, 96, 2, 6, '#2a4a1e'),
    ground(104, '#4a6a22'), path('M-6 112Q100 104 206 112V146H-6Z', '#2e4a18'),
    pool('heat', 80, 80, 60, '#ff8a2a', 0.5),
    path(flames(R, 10, 30, 80, 82, 8, 20, 3, 6), 'url(#fire)', 'opacity=".85" transform="rotate(-14 60 84)"'),
    g('filter="url(#rim)"', [wolfP(98, 100, 1.55)]), eye(144, 74, 1, '#ffe86a'),
    path(flames(R, 7, 70, 118, 86, 6, 14, 2, 4), 'url(#fire)'),
    path(leaves(R, 20, 0, 108, 200, 136, 6), '#7ad04a'), path(leaves(R, 8, 20, 112, 180, 132, 4), '#ffe07a'),
    specks(R, 40, 0, 40, 200, 110, '#ffb050', 0.3, 1.2), sparkles(R, 8, 120, 6, 196, 60, '#fff4c0', 1.6),
  ]);
}

/** WRG enchantment 4: a tribal war-band of four spear warriors dances around a roaring bonfire beneath a tall sun-totem, shouting their pride as sparks fly up into a sunset over the green jungle. */
export function ewrg4() {
  const R = rng(99323);
  const fx = 100, gy = 122;
  const men = [
    biped({ x: 30, ground: gy, h: 46, build: 1.05, stance: 0.9, armR: [0.8, -0.6, 1.2, -2.0], armL: [0.8, 0.6, 1.6, 1.2] }),
    biped({ x: 62, ground: gy - 2, h: 42, build: 1.0, stance: 0.5, armR: [1.0, -1.0, 1.8, -1.8], armL: [0.9, 0.2, 1.4, -0.8] }),
    biped({ x: 140, ground: gy - 2, h: 42, build: 1.0, stance: 0.5, armL: [1.0, -1.0, 1.8, -1.8], armR: [0.9, 0.2, 1.4, -0.8] }),
    biped({ x: 172, ground: gy, h: 46, build: 1.05, stance: 0.9, armL: [0.8, -0.6, 1.2, -2.0], armR: [0.8, 0.6, 1.6, 1.2] }),
  ];
  const spear = (b, side, dx, dy) => { const [x, y] = b.hands[side]; return stroke(`M${r1(x - dx * 0.5)} ${r1(y - dy * 0.5)}L${r1(x + dx)} ${r1(y + dy)}`, 1.3) + path(`M${r1(x + dx - 1.6)} ${r1(y + dy)}l${r1(1.6 + dx * 0.12)} ${r1(dy * 0.16)}l${r1(1.6 - dx * 0.12)} ${r1(-dy * 0.16)}Z`, SIL); };
  return svg(defsWRG(), [
    rect('url(#sky)'), sunDisc(164, 22, 6),
    g('', Array.from({ length: 6 }, (_, i) => oak(R, i * 40 + 4, 104, between(R, 34, 48), '#2a4a1e'))), ridge(R, 102, 2, 6, '#2a4a1e'),
    ground(112, '#3a5a1e'), path('M-6 120Q100 112 206 120V146H-6Z', '#24401a'),
    pool('bon', fx, gy - 24, 50, '#ff9a3a', 0.75),
    g('filter="url(#rim)"', [stroke(`M${fx} ${gy}V${gy - 70}`, 3), ...men.map((b) => fig(b)), spear(men[0], 'R', 6, -22), spear(men[1], 'R', 4, -24), spear(men[2], 'L', -4, -24), spear(men[3], 'L', -6, -22), path(`M${fx - 14} ${gy}l6 -8h16l6 8Z`, SIL)]),
    `<g transform="translate(${fx} ${gy - 74})">${circ(0, 0, 8, '#ffe890', 'filter="url(#soft)"')}${rays(0, 0, 8, 15, 12, '#ffe890', 1.4, 0.9)}${circ(0, 0, 5, '#fffbe0')}</g>`,
    path(flames(R, 10, fx - 14, fx + 14, gy - 6, 14, 30, 3, 7), 'url(#fire)'),
    path(leaves(R, 16, 0, 116, 200, 136, 6), '#6ac84a'),
    specks(R, 50, 60, 20, 140, 116, '#ffb050', 0.3, 1.2), sparkles(R, 6, 70, 6, 130, 40, '#fff4c0', 1.6),
  ]);
}

/* ------------------------------------------------------------------ white-blue-black */

/** WUB enchantment 3: a hooded archivist of a secret order holds out an open tome that glows ice-blue, a golden seal-circle turning above its pages, while a violet eye watches from the shadowed arches behind. */
export function ewub3() {
  const R = rng(99331);
  const p = robed(84, 124, 60, { armR: [0.9, 0.9, 2.0, 0.9], armL: [-0.3, 1.1, -1.2, 1.2] }, 1);
  const [bx, by] = p.b.hands.R;
  const tx = bx + 2, ty = by - 2;
  const book = `M${r1(tx - 12)} ${r1(ty - 2)}Q${r1(tx - 6)} ${r1(ty - 6)} ${r1(tx)} ${r1(ty - 2)}Q${r1(tx + 6)} ${r1(ty - 6)} ${r1(tx + 12)} ${r1(ty - 2)}L${r1(tx + 12)} ${r1(ty + 2)}Q${r1(tx + 6)} ${r1(ty - 2)} ${r1(tx)} ${r1(ty + 2)}Q${r1(tx - 6)} ${r1(ty - 2)} ${r1(tx - 12)} ${r1(ty + 2)}Z`;
  const arch = (x, w, h) => `M${x - w / 2} 124V${124 - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V124Z`;
  return svg(defsWUB(), [
    rect('url(#sky)'), path('M-6 124V-6H206V124Z', '#141030', 'opacity=".75"'),
    path(arch(30, 34, 96) + arch(170, 34, 96), '#2a2458'), path(arch(30, 26, 90) + arch(170, 26, 90), '#0e0a22'),
    pool('eye', 170, 54, 26, '#b060ff', 0.8), `<ellipse cx="170" cy="54" rx="9" ry="4" fill="#d8a8ff"/>`, circ(170, 54, 3, '#1a0828'), circ(171, 53, 1, '#ffffff'),
    beam(150, -10, tx, ty, 6, 22, '#bfe4ff', 0.25),
    ground(124, '#1a1634'),
    pool('book', tx, ty - 6, 40, '#8ad0ff', 0.85),
    g('filter="url(#rim)"', [p.svg]),
    path(book, '#eaf6ff', 'stroke="#8ad0ff" stroke-width=".6"'), stroke(`M${r1(tx)} ${r1(ty - 2)}V${r1(ty + 2)}`, 0.5, '#5a8ac0'),
    flat(tx, ty - 20, 0.4, `<g filter="url(#glow)" opacity=".7">${glyph(tx, ty - 20, 16, '#ffe890', 10)}</g>${glyph(tx, ty - 20, 16, '#ffe890', 10)}`),
    beam(tx, ty - 2, tx, ty - 22, 8, 14, '#cfeaff', 0.4),
    ...[[60, 124], [132, 124]].map(([x, y]) => path(`M${x - 1.4} ${y}v-10h2.8v10Z`, '#e8dcc0') + pool(`cd${x}`, x, y - 13, 10, '#ffc860', 0.8) + circ(x, y - 12, 1.6, '#fff4b0')),
    sparkles(R, 10, tx - 22, ty - 40, tx + 22, ty, '#ffffff', 1.6), specks(R, 20, 120, 20, 200, 100, '#c08aff', 0.3, 1), specks(R, 16, tx - 20, ty - 30, tx + 20, ty, '#bfeaff', 0.3, 1),
  ]);
}

/** WUB enchantment 5: a robed lawgiver on a sea crag raises her staff as a vast golden sigil of law with a watching eye spreads over a white-spired city, blue chains of light binding the violet storm back at the edges of the sky. */
export function ewub5() {
  const R = rng(99332);
  const p = robed(40, 120, 48, { armR: [0.5, -1.2, 0.8, -2.6], armL: [0.6, 1.2, 0.9, 2.3] }, 1);
  const [sx, sy] = p.b.hands.R;
  const city = spire(118, 100, 8, 40) + spire(134, 100, 10, 52) + spire(150, 100, 8, 36) + spire(166, 100, 7, 30) + 'M108 100V88h70v12Z' + house(100, 100, 1.2) + house(178, 100, 1.2);
  const chain = (x0, y0, x1, y1) => { const n = 8; return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, a = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI; return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="3.4" ry="1.6" transform="rotate(${r1(a + (i % 2) * 90 * 0)} ${r1(x)} ${r1(y)})" fill="none" stroke="#bfeaff" stroke-width="1"/>`; }).join(''); };
  return svg(defsWUB(), [
    rect('url(#sky)'),
    path(cloud(10, 30, 40) + cloud(198, 26, 40) + cloud(4, 70, 30) + cloud(200, 66, 30), '#5a1a7a', 'opacity=".8" filter="url(#smoke)"'),
    zap(bolt(2, 20, 20, 60, 99332, 5, 5), 1, '#b060ff', '#f0d8ff'), zap(bolt(198, 14, 184, 54, 99333, 5, 5), 1, '#b060ff', '#f0d8ff'),
    pool('sig', 140, 42, 70, '#fff0b0', 0.7),
    `<g filter="url(#glow)" opacity=".6">${glyph(140, 42, 34, '#ffe890', 14)}</g>`, glyph(140, 42, 34, '#ffe890', 14), glyph(140, 42, 20, '#fff4c0', 8),
    `<ellipse cx="140" cy="42" rx="11" ry="5.4" fill="#fffbe8"/>`, circ(140, 42, 4, '#4aa8ff'), circ(140, 42, 1.8, '#06081a'),
    glow(`M106 42L30 40M174 42L190 46M140 8L150 -6M140 76V88`, 0.6, '#9ad8ff', 0.5),
    chain(106, 42, 26, 44), chain(174, 42, 196, 40),
    beam(140, 50, 140, 96, 4, 20, '#fff2b0', 0.25),
    ground(100, 'url(#sea)'), path('M100 100h90', 'none', 'stroke="#bfeaff" stroke-width=".8" opacity=".6"'),
    path(city, '#d8e4f4'), path(city, 'none', 'stroke="#ffe890" stroke-width=".5" opacity=".8"'),
    stroke(`M70 112q12 -2 24 0M110 118q14 -2 28 0M150 112q12 -2 24 0`, 0.7, '#bfeaff', 'opacity=".6"'),
    g('filter="url(#rim)"', [path('M-6 146V112Q10 104 30 106Q56 108 70 120L80 146Z', SIL), p.svg, stroke(`M${r1(sx)} ${r1(sy - 12)}L${r1(sx - 2)} 120`, 1.6)]),
    circ(sx, sy - 14, 3, '#fff2b0', 'filter="url(#glow)"'), circ(sx, sy - 14, 1.8, '#ffffff'), glow(`M${r1(sx)} ${r1(sy - 14)}L106 42`, 0.6, '#ffe890', 0.6),
    sparkles(R, 10, 100, 10, 190, 80, '#fff4c0', 1.6), specks(R, 20, 0, 0, 40, 90, '#d8a8ff', 0.3, 1), specks(R, 20, 160, 0, 200, 90, '#d8a8ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-blue-green */

/** WUG enchantment 2: a robed gardener-monk tips a jug and pours a ribbon of glowing blue water onto a small green sapling in a shaft of warm gold morning light. */
export function ewug2() {
  const R = rng(99341);
  const p = robed(78, 122, 56, { armR: [0.9, 0.5, 1.9, 0.2], armL: [-0.4, 1.0, -1.5, 0.6] }, 1);
  const [hx, hy] = p.b.hands.R;
  const jx = hx + 4, jy = hy - 1, sx = 128, gy = 122;
  const jug = `M${r1(jx - 4)} ${r1(jy - 5)}Q${r1(jx - 7)} ${r1(jy + 2)} ${r1(jx - 2)} ${r1(jy + 6)}Q${r1(jx + 4)} ${r1(jy + 6)} ${r1(jx + 6)} ${r1(jy + 1)}L${r1(jx + 10)} ${r1(jy - 1)}L${r1(jx + 5)} ${r1(jy - 4)}Q${r1(jx + 2)} ${r1(jy - 7)} ${r1(jx - 4)} ${r1(jy - 5)}Z`;
  const water = `M${r1(jx + 10)} ${r1(jy - 1)}Q${r1(sx - 2)} ${r1(jy - 4)} ${r1(sx - 1)} ${r1(gy - 26)}`;
  return svg(defsWUG(), [
    rect('url(#sky)'), beam(sx + 30, -6, sx, gy - 10, 5, 22, '#fff2b0', 0.4), pool('sun', sx + 30, 14, 40, '#fff2b0', 0.6),
    g('', Array.from({ length: 6 }, (_, i) => oak(R, i * 40 + 6, 104, between(R, 26, 38), '#2a5a4a'))), ridge(R, 102, 2, 6, '#2a5a44'),
    ground(112, '#3a6a3a'), path('M-6 120Q100 114 206 120V146H-6Z', '#24502a'),
    pool('sap', sx, gy - 14, 26, '#9aff8a', 0.7),
    g('filter="url(#rim)"', [p.svg, path(jug, SIL)]),
    glow(water, 1.4, '#7ad0ff', 0.9), stroke(water, 0.6, '#eaf8ff'),
    path(taper([[sx, gy, 2.2], [sx - 1, gy - 12, 1.6], [sx + 1, gy - 24, 0.8]]), '#3aa83a'),
    path(leaf(sx - 0.6, gy - 10, 10, Math.PI + 0.4) + leaf(sx, gy - 15, 11, -0.5) + leaf(sx + 0.6, gy - 21, 8, -2.3), '#8aff7a'),
    ...[20, 30].map((r) => flat(sx, gy, 0.22, circ(sx, gy, r, 'none', 'stroke="#a8e0ff" stroke-width="1.2" opacity=".7"'))),
    specks(R, 16, sx - 10, gy - 24, sx + 10, gy - 2, '#cfefff', 0.3, 0.9), sparkles(R, 8, sx - 16, 30, sx + 40, 100, '#fff4c0', 1.5),
  ]);
}

/** WUG enchantment 3: a white stag stands in a still blue forest pool, a golden halo glowing between its antlers, its reflection shimmering in the water beneath green willows. */
export function ewug3() {
  const R = rng(99342);
  const dx = 82, gy = 108, s = 1.35;
  return svg(defsWUG(), [
    rect('url(#sky)'), pool('sun', 120, 30, 60, '#fff4c0', 0.5),
    g('', Array.from({ length: 7 }, (_, i) => oak(R, i * 32 + 4, 96, between(R, 32, 46), '#2a5a3a'))), ridge(R, 94, 2, 6, '#2a5a3a'),
    ground(gy, 'url(#sea)'),
    `<g opacity=".35" transform="translate(0 ${gy * 2}) scale(1 -1)">${deer(dx, gy, s, true, 1, '#0b1a2a')}</g>`,
    ...[[dx + 10, 30], [dx + 10, 44]].map(([x, r]) => flat(x, gy, 0.18, circ(x, gy, r, 'none', 'stroke="#a8e0ff" stroke-width="1.2" opacity=".7"'))),
    pool('halo', dx + 24 * s, gy - 66 * s, 30, '#ffe890', 0.85),
    `<circle cx="${r1(dx + 24 * s)}" cy="${r1(gy - 64 * s)}" r="9" fill="none" stroke="#ffe890" stroke-width="3" opacity=".6" filter="url(#glow)"/><circle cx="${r1(dx + 24 * s)}" cy="${r1(gy - 64 * s)}" r="9" fill="none" stroke="#fffbe8" stroke-width="1.2"/>`,
    g('filter="url(#rim)"', [deer(dx, gy, s, true), solid(trunk(14, 128, 110, 0.8) + trunk(186, 128, 110, 0.8))]),
    eye(dx + 28 * s, gy - 46 * s, 0.9, '#ffe86a'),
    path(canopy(R, 14, 26, 34, 16, 80, 8) + canopy(R, 186, 26, 34, 16, 80, 8), '#2a6a32'), stroke(Array.from({ length: 12 }, (_, i) => `M${r1(-6 + i * 4)} ${r1(30 + (i % 3) * 4)}q2 18 -2 ${r1(34 + (i % 4) * 6)}M${r1(206 - i * 4)} ${r1(30 + (i % 3) * 4)}q-2 18 2 ${r1(34 + (i % 4) * 6)}`).join(''), 0.8, '#7ad04a', 'opacity=".9"'),
    path(leaves(R, 24, 0, 20, 50, 90, 4) + leaves(R, 24, 150, 20, 200, 90, 4), '#7ad04a'),
    sparkles(R, 10, dx - 10, 10, dx + 70, 70, '#fff4c0', 1.6), specks(R, 20, 40, 100, 160, 136, '#cfefff', 0.3, 1),
  ]);
}

/** WUG enchantment 5: a floating sky grove, an island of rock carrying a great green tree drifting above the clouds, blue waterfalls pouring from its edges into the mist as a golden sun blazes behind and a robed keeper stands beneath the boughs. */
export function ewug5() {
  const R = rng(99343);
  const ix = 100, iy = 88;
  const island = `M${ix - 56} ${iy}Q${ix - 40} ${iy - 4} ${ix} ${iy - 3}Q${ix + 40} ${iy - 4} ${ix + 56} ${iy}L${ix + 40} ${iy + 14}L${ix + 22} ${iy + 30}L${ix + 6} ${iy + 46}L${ix - 8} ${iy + 30}L${ix - 26} ${iy + 22}L${ix - 44} ${iy + 10}Z`;
  const p = robed(ix + 30, iy - 2, 18, { armR: [0.4, 1.2, 0.6, 2.3], armL: [0.4, 1.2, 0.6, 2.3] }, -1);
  const falls = [[ix - 50, iy + 3], [ix + 46, iy + 6], [ix - 20, iy + 22]];
  return svg(defsWUG(), [
    rect('url(#sky)'), sunDisc(ix - 4, 30, 10),
    path(cloud(30, 124, 40) + cloud(100, 132, 44) + cloud(176, 122, 40), '#e8f4f0', 'opacity=".85"'), path(cloud(20, 60, 18) + cloud(184, 50, 20), '#e8f4f0', 'opacity=".55"'),
    path('M150 56l8 -4 8 4 8 -6 8 6l-6 4h-20Z', '#3a6a7a', 'opacity=".7"'),
    ...falls.map(([x, y]) => beam(x, y, x + (x < ix ? -2 : 2), 128, 2, 5, '#9ad8ff', 0.75) + beam(x, y, x, 128, 0.6, 1.4, '#eaf8ff', 0.9)),
    pool('ig', ix, iy - 30, 70, '#9aff8a', 0.35),
    g('filter="url(#rim)"', [solid(island + trunk(ix - 6, iy - 2, 64, 0.9)), p.svg]),
    path(canopy(R, ix - 6, iy - 58, 50, 20, 240, 9), '#226a32'), path(canopy(R, ix - 6, iy - 60, 42, 16, 150, 8), '#6ad05a'), path(canopy(R, ix - 6, iy - 64, 26, 9, 50, 6), '#ffe07a'),
    sparkles(R, 10, 30, 10, 170, 80, '#fffbe0', 1.6), specks(R, 30, 30, 90, 170, 130, '#cfefff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-blue-red */

/** WUR enchantment 3: a disciplined battle-mage stands in a wide stance on a golden rune circle, holding crackling blue lightning in one hand and a ball of red fire in the other, perfectly balanced. */
export function ewur3() {
  const R = rng(99351);
  const b = biped({ x: 100, ground: 118, h: 58, build: 1.0, stance: 1.3, armL: [1.2, 0.2, 2.4, -0.4], armR: [1.2, 0.2, 2.4, -0.4] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head, u = b.unit;
  const topknot = `M${r1(hx - 2)} ${r1(hy - u * 0.35)}a2.6 2.8 0 1 1 4 0Z`;
  return svg(defsWUR(), [
    rect('url(#sky)'), pool('sun', 100, 70, 70, '#ffd890', 0.45),
    ridge(R, 104, 4, 6, '#1a2a4a'), ground(116, '#1a2440'),
    flat(100, 118, 0.25, `<g filter="url(#glow)" opacity=".7">${glyph(100, 118, 50, '#ffe890', 12)}</g>${glyph(100, 118, 50, '#ffe890', 12)}`), pool('rc', 100, 118, 56, '#ffe890', 0.5),
    pool('ice', lx - 6, ly, 34, '#5ab0ff', 0.85), pool('flm', rx + 6, ry, 34, '#ff7a2a', 0.85),
    g('filter="url(#rim)"', [fig(b), path(topknot, SIL)]),
    zap(bolt(lx - 2, ly, lx - 30, ly - 18, 99351, 5, 5) + bolt(lx - 2, ly, lx - 28, ly + 14, 99352, 5, 5) + bolt(lx - 2, ly, lx - 14, ly - 30, 99353, 4, 4), 1, '#5ab0ff', '#eaf6ff'),
    circ(lx - 3, ly, 4.4, '#bfe4ff', 'filter="url(#soft)"'), circ(lx - 3, ly, 2.4, '#ffffff'),
    `<circle cx="${r1(rx + 4)}" cy="${r1(ry - 2)}" r="7" fill="url(#fire)"/>`, path(flames(R, 5, rx, rx + 8, ry - 4, 6, 14, 2, 4), 'url(#fire)'), circ(rx + 3, ry - 3, 2.6, '#fff6c4'),
    sparkles(R, 8, 70, 20, 130, 70, '#fff4c0', 1.5), specks(R, 20, rx - 6, ry - 30, rx + 40, ry + 10, '#ffb050', 0.3, 1), specks(R, 20, lx - 40, ly - 30, lx + 6, ly + 10, '#bfe4ff', 0.3, 1),
  ]);
}

/** WUR enchantment 4: a helmed soldier raises his sword to the storm and a blue lightning bolt strikes its blade, wreathing it in white-gold fire, his sun-marked shield on his arm and a line of spear warriors cheering behind under a fiery sunset. */
export function ewur4() {
  const R = rng(99352);
  const b = biped({ x: 92, ground: 124, h: 60, build: 1.15, stance: 0.9, armR: [0.5, -1.2, 0.7, -2.6], armL: [0.9, 0.8, 1.2, 1.4] });
  const [sx, sy] = b.hands.R, [lx, ly] = b.hands.L;
  const tipX = sx + 2, tipY = sy - 34;
  const back = [[14, 112, 14], [28, 110, 13], [42, 113, 14], [140, 112, 13], [154, 110, 14], [168, 113, 13], [184, 111, 14]];
  return svg(defsWUR(), [
    rect('url(#sky)'), path(cloud(40, 14, 40) + cloud(150, 10, 44), '#1a2a5a', 'opacity=".85" filter="url(#smoke)"'),
    zap(bolt(130, -4, tipX, tipY, 99354, 7, 7), 1.6, '#5ab0ff', '#f4faff'), pool('strike', tipX, tipY, 30, '#bfe4ff', 0.85),
    ridge(R, 104, 3, 6, '#3a2a3a'), ground(112, '#2a1e2a'),
    g('filter="url(#rim)"', [...back.map(([x, y, h], i) => warrior(x, y, h, i)), fig(b), path(helmOf(b), SIL), path(`M${r1(sx - 4)} ${r1(sy + 1)}h8v1.6h-8Z`, SIL), circ(lx + 2, ly - 4, 9, SIL)]),
    `<g transform="translate(${r1(lx + 2)} ${r1(ly - 4)})">${circ(0, 0, 6.4, 'none', 'stroke="#ffe890" stroke-width="1"')}${rays(0, 0, 1.6, 5, 8, '#ffe890', 0.8, 0.9)}${circ(0, 0, 1.6, '#fff4c0')}</g>`,
    path(blade(sx + 0.6, sy, -86, 34, 4), 'url(#fire)', 'filter="url(#soft)" opacity=".85"'), path(blade(sx + 0.6, sy, -86, 34, 2.4), '#fffbe8'),
    path(flames(R, 6, sx - 4, sx + 6, sy - 6, 6, 14, 2, 3), 'url(#fire)', 'opacity=".85"'),
    zap(bolt(tipX, tipY, tipX - 12, tipY + 10, 99355, 3, 3) + bolt(tipX, tipY, tipX + 14, tipY + 6, 99356, 3, 3), 0.7, '#5ab0ff', '#eaf6ff'),
    specks(R, 40, 0, 40, 200, 120, '#ffb050', 0.3, 1.1), sparkles(R, 10, tipX - 30, tipY - 20, tipX + 30, tipY + 30, '#eaf6ff', 1.6),
  ]);
}
