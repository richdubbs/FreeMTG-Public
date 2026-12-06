// Enchantments, part 7: white-green, white-red and five-color, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, dome, glyph, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsWG = (extra) => base([[0, '#14301a'], [0.55, '#6a9a4a'], [1, '#f4e8a8']], '#fffbe0', extra);
const defsWR = (extra) => base([[0, '#2a0e0a'], [0.55, '#b0501a'], [1, '#fae4a4']], '#fff4d0', extra);
const defs5 = (extra) => base([[0, '#120a2a'], [0.35, '#2a2a6a'], [0.7, '#6a3a5a'], [1, '#e0b070']], '#fff8e8', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/** The five colors of magic: gold, blue, violet, red, green. */
const FIVE = ['#ffd84a', '#4aa8ff', '#b06aff', '#ff5a2a', '#5ad84a'];

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
/** A kneeling figure: upper body clipped at the hip, folded legs drawn below; `top` draws the headgear. */
const kneel = (x, gy, h, dir, arms, top, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kn${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}${path(top(b), SIL)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const bearS = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [16, 12, 5], [18, 16, 4]]) + taper([[2, 6, 7], [0, 12, 5], [-2, 16, 4]]) + taper([[-14, 4, 8], [-18, 12, 5.4], [-20, 16, 4]]) + taper([[-6, 6, 8], [-6, 12, 5.4], [-4, 16, 4]]), SIL)}</g>`;
/** A deer facing right, hooves on y = 0, in local units; `antler` adds a stag's rack. */
const deerD = (antler) => smooth([[-19, -28], [-12, -34], [4, -34], [13, -32], [17, -25], [12, -18], [-4, -17], [-15, -18], [-20, -23]]) +
  taper([[11, -28, 9], [17, -38, 6], [20, -45, 4.6]]) + smooth([[17, -48], [22, -50], [28, -47], [33, -44], [34, -41, 0], [29, -40], [22, -41], [18, -43]]) +
  'M19 -47Q12 -53 9 -51Q13 -46 18 -45ZM21 -48Q19 -56 23 -58Q25 -52 23 -47Z' + taper([[-19, -28, 3], [-23, -26, 2]]) +
  taper([[12, -22, 5], [14, -12, 2.8], [13, -4, 2], [14, 0, 1.8]]) + taper([[7, -21, 5], [5, -11, 2.8], [6, -4, 2], [6, 0, 1.8]]) +
  taper([[-14, -24, 8], [-9, -14, 3.4], [-13, -5, 2.2], [-12, 0, 1.8]]) + taper([[-9, -22, 7], [-4, -13, 3.2], [-7, -5, 2.2], [-6, 0, 1.8]]) +
  (antler ? taper([[21, -49, 1.8], [19, -58, 1.4], [13, -66, 1], [10, -72, 0.6]]) + taper([[19, -57, 1.1], [25, -63, 0.7]]) + taper([[15, -63, 1], [16, -71, 0.6]]) + taper([[23, -49, 1.8], [27, -58, 1.4], [33, -64, 1], [38, -68, 0.6]]) + taper([[27, -58, 1], [25, -66, 0.6]]) : '');
const deer = (x, y, s, antler, flip = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(deerD(antler), fill)}</g>`;
/** A horse with its rider, facing right (the iwr3 cavalry shape); the rider's sword arm reaches up and forward. */
/** A galloping horse facing right, hooves near y = 20 (the sorc3 horseRide horse), in local units. */
const horseD = () => smooth([[-24, -2], [-21, -14], [-4, -16], [10, -16], [19, -10], [20, 0], [6, 4], [-14, 4]]) + smooth([[4, -14], [12, -26], [21, -35], [27, -33], [29, -26], [25, -14], [21, -2]]) + smooth([[21, -37], [28, -38], [38, -29], [42, -24], [39, -20], [32, -22], [24, -27]]) + 'M22 -36l0 -7 4 5ZM25 -37l2 -6 2 6Z' + taper([[16, -2, 6.4], [23, 6, 4], [31, 7, 2.8], [35, 5, 2.4]]) + 'M33 3l4 -1 1 5 -4 1Z' + taper([[10, 2, 6], [15, 10, 3.8], [11, 16, 2.6], [14, 20, 2.4]]) + 'M12 19h5l1 3h-6Z' + taper([[-17, 0, 9], [-24, 8, 5], [-32, 13, 3], [-38, 15, 2.4]]) + 'M-37 13l-4 1 0 4 4 -1Z' + taper([[-11, 2, 9], [-7, 10, 5], [-11, 16, 3], [-9, 20, 2.4]]) + 'M-12 19h5l1 3h-6Z' + taper([[-22, -10, 4], [-32, -8, 3], [-40, -2, 1.4]]) + taper([[7, -15, 2], [13, -24, 1.8], [19, -33, 1.2]]);
/** A knight seated astride the horse, sword raised forward; returns the svg and the sword tip in local units. */
const knightRider = (seed) => { const b = biped({ x: 0, ground: 0, h: 40, build: 1.1, armL: [-0.4, 0.8, -0.8, 1.6], armR: [0.7, -0.9, 1.3, -2.1] }); const u = b.unit, oy = -15 - b.hipY, legs = taper([[0, b.hipY, u * 0.75], [u * 1.0, b.hipY + u * 1.6, u * 0.6], [u * 0.3, b.hipY + u * 4.0, u * 0.46]]) + `M${r1(u * 0.0)} ${r1(b.hipY + u * 3.8)}h${r1(u * 1.1)}l${r1(u * 0.35)} ${r1(u * 0.5)}h${r1(-u * 1.45)}Z`; const [hx, hy] = b.hands.R; const tip = [hx + Math.cos((-60 * Math.PI) / 180) * 18 - 2, hy + Math.sin((-60 * Math.PI) / 180) * 18 + oy]; return { tip, hand: [hx - 2, hy + oy], svg: `<g transform="translate(-2 ${r1(oy)})"><clipPath id="kr${seed}"><rect x="-40" y="-60" width="80" height="${r1(b.hipY + 60)}"/></clipPath><g clip-path="url(#kr${seed})">${fig(b)}</g>${path(legs + helmOf(b) + `M${r1(b.head[0])} ${r1(b.head[1] - 4)}c-3 -5 -9 -5 -12 0c4 -2 7 -1 10 3Z` + blade(hx, hy, -60, 18, 1.8) + guardD(hx, hy), SIL)}</g>` }; };
const guardD = (x, y) => { const a = (30 * Math.PI) / 180; return `M${r1(x - Math.cos(a) * 3.4)} ${r1(y - Math.sin(a) * 3.4 - 0.6)}L${r1(x + Math.cos(a) * 3.4)} ${r1(y + Math.sin(a) * 3.4 - 0.6)}L${r1(x + Math.cos(a) * 3.4)} ${r1(y + Math.sin(a) * 3.4 + 0.6)}L${r1(x - Math.cos(a) * 3.4)} ${r1(y - Math.sin(a) * 3.4 + 0.6)}Z`; };
/** A wheat sheaf held at (x, y): stalks fanning up from the hand, bound below it. */
const sheafD = (x, y, s) => Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i - 3) * 0.17; return taper([[x + (i - 3) * 0.4 * s, y + 6 * s, 0.9 * s], [x + Math.cos(a) * 16 * s, y + Math.sin(a) * 16 * s, 0.6 * s]]); }).join('') + `M${r1(x - 2 * s)} ${r1(y + 1 * s)}h${r1(4 * s)}v${r1(1.6 * s)}h${r1(-4 * s)}Z`;
const grain = (x, y, s) => Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i - 3) * 0.17, tx = x + Math.cos(a) * 17 * s, ty = y + Math.sin(a) * 17 * s; return `<ellipse cx="${r1(tx)}" cy="${r1(ty)}" rx="${r1(1.2 * s)}" ry="${r1(3.2 * s)}" transform="rotate(${r1((a * 180) / Math.PI + 90)} ${r1(tx)} ${r1(ty)})"/>`; }).join('');
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
const leaves = (R, n, x0, y0, x1, y1, s) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, Math.PI * 2))).join('');
const glowLine = (d, w, glowC, core) => stroke(d, w * 3, glowC, 'opacity=".55" filter="url(#glow)"') + stroke(d, w, core);
const flatGlyph = (cx, cy, r, sq, color, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})">${glyph(0, 0, r, color, n)}</g>`;
const bloom = (x, y, s, c) => path(Array.from({ length: 5 }, (_, i) => leaf(x, y, s, (i / 5) * Math.PI * 2)).join(''), c) + circ(x, y, s * 0.3, '#fff8d0');
/** A sun disc: glow, rays and a bright core. */
const sun = (x, y, r, glowC, core = '#fff8d8') => pool(`sun${x}${y}`, x, y, r * 3, glowC, 0.7) + rays(x, y, r * 1.3, r * 2.6, 16, glowC, 1, 0.7) + circ(x, y, r, core, 'filter="url(#soft)"') + circ(x, y, r * 0.7, '#ffffff');
/** A banner cloth hanging from the top of a pole at (x, y), streaming toward dir. */
const flag = (x, y, w, h, dir = 1) => `M${r1(x)} ${r1(y)}C${r1(x + dir * w * 0.4)} ${r1(y - 3)} ${r1(x + dir * w * 0.7)} ${r1(y + 3)} ${r1(x + dir * w)} ${r1(y)}L${r1(x + dir * w * 0.86)} ${r1(y + h * 0.5)}L${r1(x + dir * w)} ${r1(y + h)}C${r1(x + dir * w * 0.7)} ${r1(y + h + 3)} ${r1(x + dir * w * 0.4)} ${r1(y + h - 3)} ${r1(x)} ${r1(y + h)}Z`;
/** A five-colored ring of glowing orbs. */
const orbRing = (cx, cy, r, sq, size, rot = -Math.PI / 2) => FIVE.map((c, i) => { const a = rot + (i / 5) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * sq; return pool(`orb${i}${cx}${cy}${r}`, x, y, size * 3.2, c, 0.85) + circ(x, y, size, c) + circ(x - size * 0.25, y - size * 0.25, size * 0.45, '#ffffff', 'opacity=".85"'); }).join('');
/** A five-pointed star drawn through five points on a circle. */
const star = (cx, cy, r, sq = 1, rot = -Math.PI / 2) => { const P = (i) => [cx + Math.cos(rot + (i / 5) * Math.PI * 2) * r, cy + Math.sin(rot + (i / 5) * Math.PI * 2) * r * sq]; return [0, 2, 4, 1, 3, 0].map((k, j) => `${j ? 'L' : 'M'}${r1(P(k)[0])} ${r1(P(k)[1])}`).join(''); };

/* ------------------------------------------------------------------ white-green */

/** WG enchantment 2: a farmer in a wheat field lifting a golden sheaf toward a warm beam of sunlight, green leaves drifting around it. */
export function ewg2() {
  const R = rng(97702);
  const f = biped({ x: 92, ground: 126, h: 58, build: 1.0, stance: 0.9, armL: [0.6, 1.0, 0.9, 2.0], armR: [0.5, -1.0, 0.7, -2.3] });
  const [hx, hy] = f.hands.R;
  const field = Array.from({ length: 40 }, (_, i) => { const x = i * 5.2 - 2 + between(R, -1, 1), h = between(R, 8, 14); return taper([[x, 128, 1], [x + between(R, -1.4, 1.4), 128 - h, 0.5]]); }).join('');
  return svg(defsWG(), [
    rect('url(#sky)'), g('opacity=".75"', Array.from({ length: 7 }, (_, i) => oak(R, i * 32 + 6, 100, between(R, 26, 38), '#2a4a24'))), ground(100, '#6a7a2a'), ridge(R, 108, 2, 6, '#8a8a34'),
    beam(hx + 20, -10, hx, hy - 6, 6, 18, '#fff8c8', 0.4), pool('s', hx, hy - 8, 34, '#ffe68a', 0.65),
    g('filter="url(#rim)"', [fig(f), path(cowl(f, 1), SIL), solid(sheafD(hx, hy, 1.1))]),
    g('fill="#ffd860"', [grain(hx, hy, 1.1)]),
    path(field, '#3a3a14'), path(field, '#c8a840', 'opacity=".5" transform="translate(2 4)"'),
    path(leaves(R, 10, hx - 34, hy - 30, hx + 34, hy + 30, 5), '#8ae05a'),
    sparkles(R, 8, hx - 26, hy - 34, hx + 26, hy + 10, '#ffffff', 1.8), specks(R, 26, 30, 20, 170, 110, '#fff4c0', 0.3, 1),
  ]);
}

/** WG enchantment 3: a great bear standing guard over a sleeping child under a shimmering golden dome, green leaf-light rising from the grass. */
export function ewg3() {
  const R = rng(97703);
  const child = 'M52 124q0 -9 11 -10q13 -1 20 4q5 4 0 7Z' + 'M87 113a5 5 0 1 0 .01 0Z' + taper([[60, 116, 3], [70, 112, 2.4], [80, 114, 2]]);
  return svg(defsWG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => pine(i * 27 + 4, 104, between(R, 36, 52), '#1e3a1e'))), ground(102, '#3e5426'), ridge(R, 112, 2, 6, '#33481e'),
    pool('d', 100, 104, 70, '#ffe88a', 0.45), flatGlyph(100, 122, 60, 0.16, '#8ae85a', 10),
    `<path d="M32 122A68 62 0 0 1 168 122Z" fill="#ffe68a" opacity=".2"/>`, pool('ch', 72, 116, 26, '#fff4c0', 0.8),
    g('filter="url(#rim)"', [bearS(132, 106, 1.6, -1), solid(child)]), eye(94, 79, 1.1, '#ffe04a', -1),
    `<path d="M32 122A68 62 0 0 1 168 122" fill="none" stroke="#ffe68a" stroke-width="3" opacity=".5" filter="url(#glow)"/><path d="M32 122A68 62 0 0 1 168 122" fill="none" stroke="#fff4c0" stroke-width="1.2"/><path d="M52 122A48 44 0 0 1 148 122" fill="none" stroke="#fff4c0" stroke-width=".5" stroke-dasharray="2 3" opacity=".7"/>`, path('M40 104q20 -40 60 -44', 'none', 'stroke="#ffffff" stroke-width=".8" opacity=".5"'),
    path(leaves(R, 14, 36, 70, 164, 122, 4.4), '#8ae05a', 'opacity=".9"'), ...[[46, 118], [150, 116], [120, 124], [70, 126]].map(([x, y]) => bloom(x, y, 2.6, '#fff0a0')),
    sparkles(R, 12, 40, 50, 160, 120, '#ffffff', 1.8), specks(R, 24, 0, 20, 200, 120, '#fff4c0', 0.3, 1),
  ]);
}

/** WG enchantment 4: a village gathering beneath a blessed oak hung with golden lanterns, four villagers raising their hands as green-gold light rains from its boughs. */
export function ewg4() {
  const R = rng(97704);
  const trunk = taper([[100, 126, 12], [100, 96, 8], [98, 74, 6]]) + taper([[99, 86, 4], [76, 66, 2.6], [58, 60, 1.4]]) + taper([[100, 84, 4], [124, 64, 2.6], [144, 58, 1.4]]) + taper([[98, 76, 3], [92, 52, 1.6]]) + taper([[100, 76, 3], [112, 50, 1.6]]);
  const crown = smooth([[44, 66], [50, 44], [72, 28], [100, 20], [128, 28], [152, 42], [158, 64], [138, 70], [100, 62], [64, 70]]);
  const people = [
    biped({ x: 36, ground: 128, h: 40, build: 1.0, stance: 0.8, armL: [0.4, 1.2, 0.5, 2.4], armR: [0.6, -0.8, 1.0, -2.0] }),
    biped({ x: 62, ground: 128, h: 32, build: 0.9, robe: 1, armL: [0.6, -0.8, 1.0, -2.0], armR: [0.6, -0.8, 1.0, -2.0] }),
    biped({ x: 140, ground: 128, h: 38, build: 0.95, robe: 1, armL: [0.5, -0.9, 1.0, -2.1], armR: [0.3, 1.2, 0.4, 2.4] }),
    biped({ x: 166, ground: 128, h: 26, build: 0.9, stance: 0.6, armL: [0.6, -0.8, 1.1, -1.9], armR: [0.6, -0.8, 1.1, -1.9] }),
  ];
  const lanterns = [[62, 64], [80, 70], [118, 70], [138, 64], [100, 66], [52, 58], [148, 56]];
  return svg(defsWG(), [
    rect('url(#sky)'), path('M8 104V92h8v-5h6v5h8v12ZM170 104V90l6 -6 6 6v14Z', '#2a4a2a', 'opacity=".8"'), ridge(R, 102, 2, 5, '#3a5a2a'), ground(110, '#4a6228'),
    pool('t', 100, 60, 80, '#ffe88a', 0.5), path(crown, '#3a7a2a', 'opacity=".55" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [solid(trunk + crown), ...people.map((p, i) => fig(p) + (i % 2 ? path(cowl(p, i < 2 ? 1 : -1), SIL) : ''))]),
    path(leaves(R, 30, 46, 22, 156, 66, 5), '#6ad04a', 'opacity=".9"'),
    ...lanterns.map(([x, y]) => stroke(`M${x} ${y - 8}V${y - 2}`, 0.5, '#2a2a1a') + pool(`l${x}`, x, y, 8, '#ffd860', 0.8) + `<rect x="${x - 1.6}" y="${y - 2.4}" width="3.2" height="4.4" rx="1" fill="#fff0a0"/>`),
    ...Array.from({ length: 16 }, () => { const x = between(R, 50, 150), y0 = between(R, 70, 90); return stroke(`M${r1(x)} ${r1(y0)}v${r1(between(R, 8, 20))}`, 0.7, R() > 0.5 ? '#c8ff8a' : '#fff0a0', 'opacity=".75"'); }),
    sparkles(R, 14, 30, 20, 170, 120, '#ffffff', 1.8), specks(R, 30, 0, 20, 200, 128, '#fff4c0', 0.3, 1),
  ]);
}

/** WG enchantment 5: a sacred grove where a white-gold stag stands on a glowing sun sigil in a ring of ancient oaks, shafts of gold light falling through green leaves. */
export function ewg5() {
  const R = rng(97705);
  const bigOak = (x, flip) => taper([[x, 126, 10], [x + flip * 2, 80, 7], [x + flip * 8, 40, 4]]) + taper([[x + flip * 2, 82, 4], [x + flip * 20, 60, 2]]) + taper([[x + flip * 5, 56, 3], [x + flip * 24, 34, 1.4]]) + `M${r1(x - flip * 6)} 126l${r1(-flip * 9)} 4l${r1(flip * 6)} -1Z`;
  return svg(defsWG(), [
    rect('url(#sky)'), ...[[62, 6], [100, 9], [138, 6]].map(([x, w]) => beam(x + 12, -10, x - 4, 120, w, w * 3, '#fff4b0', 0.28)),
    g('opacity=".7"', Array.from({ length: 8 }, (_, i) => oak(R, i * 28 + 10, 100, between(R, 38, 52), '#2a4a2a'))), ground(100, '#3e5a26'),
    flatGlyph(100, 122, 44, 0.22, '#ffe68a', 12), pool('sig', 100, 118, 54, '#ffe68a', 0.7), stroke(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(100 + Math.cos(a) * 14)} ${r1(122 + Math.sin(a) * 3)}L${r1(100 + Math.cos(a) * 30)} ${r1(122 + Math.sin(a) * 6.6)}`; }).join(''), 0.8, '#fff8d0'),
    g('filter="url(#rim)"', [solid(bigOak(18, 1) + bigOak(182, -1)), oak(R, 4, 128, 110, SIL), oak(R, 196, 128, 110, SIL), deer(92, 124, 1.35, true)]), eye(134, 63, 1, '#ffe86a'),
    path(leaves(R, 26, 0, 10, 60, 70, 6) + leaves(R, 26, 140, 10, 200, 70, 6), '#6ac84a'), path(leaves(R, 8, 20, 20, 180, 40, 4), '#ffe07a'),
    sparkles(R, 16, 60, 30, 150, 118, '#ffffff', 2), specks(R, 30, 0, 20, 200, 124, '#fff4c0', 0.3, 1),
  ]);
}

/** WG enchantment 6: a vast winged angel hovering over sunlit meadows, a huge golden sun halo behind her as a wide ring of flowers and green growth blooms across the land below, tiny village and herd for scale. */
export function ewg6() {
  const R = rng(97706);
  const a = biped({ x: 100, ground: 98, h: 54, build: 0.95, robe: 1, armL: [1.0, -0.4, 2.0, -1.2], armR: [1.0, -0.4, 2.0, -1.2] });
  const wy = a.shoulderY + 3;
  const village = 'M14 124V116h6v-4h4v4h6v8ZM34 124V114l4 -4 4 4v10ZM160 124V116h8v-4h4v4h6v8ZM182 124V112l4 -4 4 4v12Z';
  return svg(defsWG(), [
    rect('url(#sky)'), sun(100, a.head[1] - 4, 9, '#ffe068'), glyph(100, a.head[1] - 4, 28, '#fff8d0', 12), circ(100, a.head[1] - 4, 19, 'none', 'stroke="#ffe068" stroke-width="1.4"'),
    ridge(R, 98, 4, 4, '#5a8a3a'), ridge(R, 108, 3, 5, '#4a7a2e'), ground(118, '#3e6a26'),
    `<ellipse cx="100" cy="122" rx="96" ry="12" fill="none" stroke="#e8ff8a" stroke-width="1.6" opacity=".7"/><ellipse cx="100" cy="122" rx="66" ry="8" fill="none" stroke="#ffe68a" stroke-width="1.2" opacity=".7"/>`,
    beam(100, 60, 100, 122, 10, 60, '#fff4b0', 0.25),
    g('filter="url(#rim)"', [solid(village), ...[60, 76, 132, 146].map((x, i) => deer(x, 128 - (i % 2) * 2, 0.32, i === 1, i < 2 ? 1 : -1)),
      solid(spreadWing(a.head[0] - 6, wy, 62, 26, -1, 9) + spreadWing(a.head[0] + 6, wy, 62, 26, 1, 9)), fig(a), path(cowl(a, 1), SIL)]),
    path(Array.from({ length: 30 }, () => { const t = between(R, 0, Math.PI * 2), x = 100 + Math.cos(t) * between(R, 50, 96), y = 122 + Math.sin(t) * between(R, 6, 13); return Array.from({ length: 5 }, (_, i) => leaf(x, y, 2.2, (i / 5) * Math.PI * 2)).join(''); }).join(''), '#ffe07a'),
    path(leaves(R, 24, 4, 112, 196, 136, 3.4), '#7ae04a'),
    pool('h1', a.hands.L[0], a.hands.L[1], 7, '#fff8d0', 0.9), pool('h2', a.hands.R[0], a.hands.R[1], 7, '#fff8d0', 0.9),
    sparkles(R, 20, 0, 0, 200, 120, '#ffffff', 2.2), specks(R, 40, 0, 0, 200, 136, '#fff4c0', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-red */

/** WR enchantment 2: a knight kneeling on one knee with both hands resting on the pommel of his planted sword, a single crown of white-gold flame burning just above his helm. */
export function ewr2() {
  const R = rng(97712);
  const x = 90, gy = 128;
  const px = x + 23, py = 88;
  const k0 = biped({ x, ground: gy + 11, h: 76, build: 0.9, stance: 0.4 });
  const u = k0.unit, sx = k0.shoulderY + u * 0.25, sw = u * 1.15 * 0.9 * 0.92;
  const hR = [(px - (x + sw)) / u, (py - sx) / u], hL = [(px - (x - sw)) / -u, (py - sx) / u];
  const k = biped({ x, ground: gy + 11, h: 76, build: 0.9, stance: 0.4, farArm: 'L', armL: [hL[0] * 0.5, hL[1] * 0.5 + 0.9, hL[0], hL[1]], armR: [hR[0] * 0.4, hR[1] * 0.5 + 1.0, hR[0], hR[1]] });
  const hip = k.hipY, w = u * 0.6;
  const front = taper([[x + u * 0.25, hip, w * 1.3], [x + u * 1.6, hip - u * 0.25, w * 1.05], [x + u * 1.7, gy - u * 0.35, w * 0.8]]) + `M${r1(x + u * 1.25)} ${r1(gy - u * 0.5)}h${r1(u * 0.9)}l${r1(u * 0.5)} ${r1(u * 0.5)}h${r1(-u * 1.4)}Z`;
  const back = taper([[x - u * 0.25, hip, w * 1.3], [x - u * 0.75, gy - u * 0.35, w * 1.0]]) + taper([[x - u * 0.75, gy - u * 0.25, w * 0.95], [x - u * 2.1, gy - u * 0.3, w * 0.75], [x - u * 2.5, gy - u * 0.4, w * 0.65]]) + `M${r1(x - u * 2.3)} ${r1(gy - u * 0.75)}l${r1(-u * 0.5)} ${r1(u * 0.1)}l${r1(-u * 0.35)} ${r1(u * 0.65)}h${r1(u * 0.75)}Z`;
  const sword = blade(px, py + 7, 90, gy - py - 7, 3) + `M${px - 6} ${py + 5}h12v2.4h-12ZM${px - 1.2} ${py}h2.4v6h-2.4Z` + `M${px} ${py - 2.6}a2.2 2.2 0 1 0 .01 0Z`;
  const [kx, ky] = k.head, top = ky - u * 0.75;
  const crown = (() => { const n = 7, x0 = kx - 8, x1 = kx + 8; let d = `M${r1(x0)} ${r1(top)}`; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.5) / n, t2 = (i + 1) / n, hgt = 6 + Math.sin(t1 * Math.PI) * 7 + (i % 2) * 2; d += `Q${r1(x0 + (x1 - x0) * t0 + 1)} ${r1(top - hgt * 0.5)} ${r1(x0 + (x1 - x0) * t1)} ${r1(top - hgt)}Q${r1(x0 + (x1 - x0) * t1 + 1)} ${r1(top - hgt * 0.4)} ${r1(x0 + (x1 - x0) * t2)} ${r1(top - 2)}`; } return d + `L${r1(x1)} ${r1(top + 1)}Q${r1(kx)} ${r1(top + 3)} ${r1(x0)} ${r1(top + 1)}Z`; })();
  return svg(defsWR(), [
    rect('url(#sky)'), ridge(R, 100, 3, 5, '#6a2a12'), ground(112, '#3a1a0a'),
    pool('aura', kx, ky - 8, 44, '#ffd070', 0.55), beam(kx, -10, kx, 126, 6, 22, '#fff4d0', 0.25),
    `<clipPath id="kup"><rect x="-10" y="-10" width="220" height="${r1(hip + u * 0.3 + 10)}"/></clipPath>`,
    g('filter="url(#rim)"', [solid(back + front), `<g clip-path="url(#kup)">${fig(k)}</g>`, path(helmOf(k) + `M${r1(kx - 2)} ${r1(ky - 4)}c-4 -4 -10 -3 -13 2c4 -2 8 -1 11 2Z`, SIL), solid(sword)]),
    pool('c', kx, top - 6, 16, '#fff6c4', 0.8), path(crown, '#ffb040', 'filter="url(#glow)" opacity=".7"'), path(crown, 'url(#fire)'),
    stroke(`M${r1(kx - 8)} ${r1(top + 1)}Q${r1(kx)} ${r1(top + 3)} ${r1(kx + 8)} ${r1(top + 1)}`, 1, '#fff4d0'),
    stroke(`M${px} ${py + 12}V${gy - 2}`, 0.7, '#fff4d0', 'opacity=".8"'),
    sparkles(R, 8, kx - 30, ky - 40, kx + 30, ky + 10, '#fff4d0', 1.6), specks(R, 20, 0, 20, 200, 120, '#ffb050', 0.3, 1),
  ]);
}

/** WR enchantment 3: a standard-bearer planting a tall war banner bearing a golden sun, its cloth edged in living flame, soldiers rallying behind. */
export function ewr3() {
  const R = rng(97713);
  const b = biped({ x: 86, ground: 128, h: 60, build: 1.15, stance: 1.3, armL: [-0.7, 0.4, -1.3, 0.3], armR: [0.7, -0.6, 1.1, -1.5] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const dx = rx - lx, dy = ry - ly, n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
  const top = [rx + ux * 46, ry + uy * 46], bot = [lx - ux * 14, ly - uy * 14];
  const cloth = flag(top[0], top[1] + 2, 40, 26, 1);
  return svg(defsWR(), [
    rect('url(#sky)'), ridge(R, 104, 3, 5, '#6a2a12'), ground(118, '#3a1a0a'),
    g('opacity=".85" filter="url(#rim)"', [troop(R, 120, 196, 124, 16, SIL), troop(R, 4, 50, 124, 14, SIL)]),
    pool('fl', top[0] + 20, top[1] + 14, 44, '#ffb04a', 0.55),
    g('filter="url(#rim)"', [fig(b), path(helmOf(b) + `M${r1(b.head[0])} ${r1(b.head[1] - 6)}c-4 -6 -12 -6 -14 0c5 -2 9 -1 12 3Z`, SIL), stroke(`M${r1(bot[0])} ${r1(bot[1])}L${r1(top[0])} ${r1(top[1])}`, 2)]),
    path(cloth, '#fff0d0', 'filter="url(#glow)" opacity=".6"'), path(cloth, '#f4e8d0'), path(flames(R, 8, top[0] + 4, top[0] + 40, top[1] + 3, 5, 11, 2, 3.4), 'url(#fire)'),
    circ(top[0] + 19, top[1] + 15, 5.4, '#e8a030'), rays(top[0] + 19, top[1] + 15, 6.6, 9.6, 12, '#e8a030', 0.9, 1), circ(top[0] + 19, top[1] + 15, 3, '#ffe060'),
    circ(top[0], top[1] - 2, 2, '#ffe060', 'filter="url(#soft)"'),
    specks(R, 30, 0, 10, 200, 126, '#ffb050', 0.3, 1.2), sparkles(R, 8, 90, 10, 190, 80, '#fff4d0', 1.6),
  ]);
}

/** WR enchantment 4: a knight astride a galloping horse charging with a sword wreathed in white fire, a long trail of flame streaming out behind them. */
export function ewr4() {
  const R = rng(97714);
  const S = 1.6, X = 108, Y = 98;
  const kr = knightRider(4);
  const [tx, ty] = [X + kr.tip[0] * S, Y + kr.tip[1] * S];
  return svg(defsWR(), [
    rect('url(#sky)'), path(cloud(30, 30, 30) + cloud(170, 22, 26), '#ffd0a0', 'opacity=".35" filter="url(#smoke)"'), ridge(R, 100, 3, 5, '#6a2a12'), ground(122, '#3a1a0a'),
    pool('a', X - 30, Y - 4, 90, '#ffa040', 0.5),
    `<g transform="translate(${X - 24 * S} ${Y - 10}) rotate(-90)">${path(flames(rng(97790), 10, -14, 14, 0, 20, 60, 4, 7), 'url(#fire)', 'opacity=".85"')}</g>`,
    `<g transform="translate(${X - 22 * S} ${Y + 10}) rotate(-96)">${path(flames(rng(97791), 8, -10, 10, 0, 16, 44, 3, 6), 'url(#fire)', 'opacity=".75"')}</g>`,
    g('filter="url(#rim)"', [`<g transform="translate(${X} ${Y}) scale(${S})">${solid(horseD())}${kr.svg}</g>`]), eye(X + 31 * S, Y - 30 * S, 0.9, '#ffe04a'),
    glowLine(`M${r1(X + kr.hand[0] * S)} ${r1(Y + kr.hand[1] * S)}L${r1(tx)} ${r1(ty)}`, 1.2, '#ffb04a', '#fffbe8'), pool('t', tx, ty, 14, '#fff6c4', 0.85), path(flames(R, 5, tx - 5, tx + 5, ty + 5, 6, 12, 2, 3.4), 'url(#fire)'),
    path(cloud(24, 124, 16) + cloud(50, 128, 12), '#c8a070', 'opacity=".45" filter="url(#smoke)"'),
    specks(R, 40, 0, 10, 200, 126, '#ffb050', 0.3, 1.2), sparkles(R, 10, 60, 10, 180, 90, '#fff4d0', 1.8),
  ]);
}

/** WR enchantment 5: a knight on a high rock raising his sword to the sky, great wings of white-gold fire spreading behind him over a cheering army below. */
export function ewr5() {
  const R = rng(97715);
  const k = biped({ x: 100, ground: 96, h: 52, build: 1.15, stance: 1.1, armL: [-0.5, 1.0, -0.8, 2.0], armR: [0.4, -1.1, 0.5, -2.5] });
  const [hx, hy] = k.hands.R;
  const wy = k.shoulderY + 4;
  return svg(defsWR([lin('wfire', [[0, '#fffbe8'], [0.4, '#ffd060'], [1, '#f0501e']])]), [
    rect('url(#sky)'), ridge(R, 106, 3, 5, '#5a2410'), ground(118, '#3a1a0a'),
    pool('h', 100, wy, 90, '#ffb040', 0.55),
    path(spreadWing(96, wy, 84, 36, -1) + spreadWing(104, wy, 84, 36, 1), 'url(#wfire)', 'opacity=".55" filter="url(#glow)"'), path(spreadWing(96, wy, 80, 34, -1) + spreadWing(104, wy, 80, 34, 1), 'url(#wfire)', 'opacity=".85"'),
    g('filter="url(#rim)"', [path('M58 128L70 104L84 98L96 94H108L122 98L134 106L144 128Z', SIL), fig(k), path(helmOf(k), SIL), path(blade(hx, hy, -88, 30, 3) + `M${r1(hx - 5)} ${r1(hy - 1)}h10v2h-10Z`, SIL)]),
    pool('tip', hx, hy - 30, 14, '#ffffff', 0.9), rays(hx, hy - 30, 3, 14, 10, '#fff4d0', 0.8, 0.9),
    g('filter="url(#rim)"', [troop(R, 2, 56, 130, 13, SIL), troop(R, 146, 198, 130, 13, SIL)]),
    path(flames(R, 10, 0, 200, 134, 4, 10, 3, 5), 'url(#fire)', 'opacity=".6"'),
    specks(R, 40, 0, 0, 200, 126, '#ffd080', 0.3, 1.2), sparkles(R, 12, 20, 0, 180, 90, '#fff4d0', 2),
  ]);
}

/** WR enchantment 6: a blazing sun sigil burning in the sky pours a column of sunfire onto a battlefield, where a host of knights with raised swords and flame-crowned war banners marches beneath it. */
export function ewr6() {
  const R = rng(97716);
  const knights = [30, 58, 142, 170].map((x, i) => biped({ x, ground: 128, h: 34 + (i % 2) * 4, build: 1.1, stance: 1.0, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.3, -1.1, 0.4, -2.4] }));
  const poles = [44, 156];
  return svg(defsWR(), [
    rect('url(#sky)'), path(cloud(40, 40, 40) + cloud(170, 46, 36), '#ff9a5a', 'opacity=".4" filter="url(#smoke)"'),
    pool('s', 100, 34, 90, '#ffd070', 0.6), ...[0, 1, 2].map((k) => `<circle cx="100" cy="34" r="${22 + k * 10}" fill="none" stroke="${k === 1 ? '#ff7a2a' : '#fff4d0'}" stroke-width="${1.6 - k * 0.3}" opacity="${r1(0.9 - k * 0.15)}"/>`).join(''),
    glyph(100, 34, 30, '#fff4d0', 12), rays(100, 34, 44, 96, 28, '#ffe0a0', 0.8, 0.45), circ(100, 34, 14, '#fff6c4', 'filter="url(#soft)"'), circ(100, 34, 9, '#ffffff'),
    beam(100, 40, 100, 128, 10, 36, '#fff4d0', 0.55), beam(100, 40, 100, 128, 4, 12, '#ffffff', 0.7),
    ridge(R, 108, 3, 5, '#5a2410'), ground(120, '#3a1a0a'), troop(R, 70, 132, 124, 9, '#1a0a04'),
    path(flames(R, 12, 64, 136, 128, 8, 24, 4, 8), 'url(#fire)'), `<ellipse cx="100" cy="128" rx="44" ry="5" fill="#ffd08a" opacity=".7" filter="url(#glow)"/>`,
    g('filter="url(#rim)"', [...knights.map((k) => fig(k) + path(helmOf(k), SIL) + path(blade(k.hands.R[0], k.hands.R[1], -86, 16, 2), SIL)), stroke(poles.map((x) => `M${x} 128V70`).join(''), 1.6)]),
    ...poles.map((x, i) => path(flag(x, 70, 22, 14, i ? -1 : 1), '#f4e8d0') + path(flames(R, 5, x - 2, x + 2, 72, 6, 12, 2, 3), 'url(#fire)')),
    specks(R, 50, 0, 0, 200, 126, '#ffd080', 0.3, 1.2), sparkles(R, 14, 0, 0, 200, 100, '#fff4d0', 2),
  ]);
}

/* ------------------------------------------------------------------ five-color */

/** WUBRG enchantment 4: a robed sage kneeling at the heart of a star-shaped sigil, five orbs of gold, blue, violet, red and green light circling her in harmony. */
export function ewubrg4() {
  const R = rng(97724);
  const k = kneel(96, 120, 60, 1, { armL: [0.9, 0.2, 1.8, -0.6], armR: [0.9, 0.2, 1.8, -0.6] }, (b) => cowl(b, 1));
  const cy = k.b.shoulderY + 6;
  return svg(defs5(), [
    rect('url(#sky)'), ridge(R, 100, 3, 5, '#2a2440'), ground(110, '#1e1a2e'),
    ...FIVE.map((c, i) => pool(`bg${i}`, 20 + i * 40, 40 + (i % 2) * 20, 48, c, 0.45)),
    `<g transform="translate(100 120) scale(1 .2)"><circle r="56" fill="none" stroke="#fff8e8" stroke-width="2"/><path d="${star(0, 0, 54)}" fill="none" stroke="#fff8e8" stroke-width="2.4"/></g>`,
    pool('c', 100, 116, 40, '#fff0d0', 0.5),
    g('filter="url(#rim)"', [k.svg]),
    ...FIVE.map((c, i) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; return pool(`gp${i}`, 100 + Math.cos(a) * 54, 120 + Math.sin(a) * 11, 12, c, 0.9); }),
    orbRing(100, cy, 52, 0.42, 5, -Math.PI / 2 + 0.3),
    `<ellipse cx="100" cy="${r1(cy)}" rx="52" ry="${r1(52 * 0.42)}" fill="none" stroke="#fff8e8" stroke-width=".6" opacity=".6" stroke-dasharray="2 3"/>`,
    sparkles(R, 12, 40, 20, 160, 120, '#ffffff', 1.8), specks(R, 30, 0, 0, 200, 120, '#fff8e8', 0.3, 1),
  ]);
}

/** WUBRG enchantment 5: five standing stones in a ring, each crowned with a flame of a different color (gold, blue, violet, red, green), a robed mage at the center raising both arms as their light braids into a star above. */
export function ewubrg5() {
  const R = rng(97725);
  const m = biped({ x: 100, ground: 122, h: 44, build: 0.95, robe: 1, armL: [0.6, -0.8, 1.0, -2.1], armR: [0.6, -0.8, 1.0, -2.1] });
  const st = FIVE.map((c, i) => { const a = Math.PI / 2 + (i / 5) * Math.PI * 2 + Math.PI / 5, sn = Math.sin(a); return { c, x: 100 + Math.cos(a) * 78, y: 116 + sn * 12, h: 40 * (1 + sn * 0.25), w: 7 * (1 + sn * 0.2), back: sn < 0 }; });
  const mono = ({ x, y, h, w }) => `M${r1(x - w)} ${r1(y)}L${r1(x - w * 0.85)} ${r1(y - h)}Q${r1(x)} ${r1(y - h - w * 0.5)} ${r1(x + w * 0.85)} ${r1(y - h)}L${r1(x + w)} ${r1(y)}Z`;
  const sy = 34;
  const tip = ({ x, y, h, w }) => [x, y - h - w * 0.5];
  const fl = (s, i) => { const [x, y] = tip(s); const d = flames(rng(97750 + i), 4, x - 3, x + 3, y + 2, 7, 13, 2, 3.4); return pool(`sf${i}`, x, y - 4, 16, s.c, 0.9) + path(d, s.c) + path(d, '#ffffff', 'opacity=".5" transform="translate(0 2) scale(1 1)"'); };
  const link = (s, i) => { const [x, y] = tip(s); return glowLine(`M${r1(x)} ${r1(y - 8)}Q${r1((x + 100) / 2)} ${r1(sy + 20)} 100 ${sy}`, 0.9, s.c, s.c); };
  return svg(defs5(), [
    rect('url(#sky)'), ridge(R, 96, 4, 5, '#2a2440'), ground(104, '#1e1a2e'),
    pool('star', 100, sy, 40, '#fff8e8', 0.6), path(star(100, sy, 16), 'none', 'stroke="#fff8e8" stroke-width="1"'), circ(100, sy, 4, '#ffffff', 'filter="url(#soft)"'),
    ...st.filter((s) => s.back).map((s, i) => link(s, i)), g('filter="url(#rim)"', [solid(st.filter((s) => s.back).map(mono).join(''))]), ...st.map((s, i) => (s.back ? fl(s, i) : '')),
    `<ellipse cx="100" cy="118" rx="60" ry="9" fill="none" stroke="#fff8e8" stroke-width="1.2" opacity=".7"/>`, pool('c', 100, 112, 34, '#fff0d0', 0.5),
    g('filter="url(#rim)"', [fig(m), path(cowl(m, 1), SIL)]), glowLine(`M${r1(m.hands.L[0])} ${r1(m.hands.L[1])}L100 ${sy + 6}L${r1(m.hands.R[0])} ${r1(m.hands.R[1])}`, 0.6, '#fff8e8', '#ffffff'),
    ...st.filter((s) => !s.back).map((s, i) => link(s, i + 3)), g('filter="url(#rim)"', [solid(st.filter((s) => !s.back).map(mono).join(''))]), ...st.map((s, i) => (s.back ? '' : fl(s, i))),
    sparkles(R, 14, 20, 10, 180, 110, '#ffffff', 1.8), specks(R, 30, 0, 0, 200, 124, '#fff8e8', 0.3, 1),
  ]);
}

/** WUBRG enchantment 6: a sky-wide mandala of five colored rings (gold, blue, violet, red, green) blazing over the world, five beams of colored light pouring down onto a single tower as the lands beneath glow in harmony. */
export function ewubrg6() {
  const R = rng(97726);
  const cx = 100, cy = 40;
  const tower = 'M94 126V82L92 78h4V68l4 -10 4 10V78h4l-2 4V126Z';
  const town = 'M10 128V120h6v-5h4v5h6v8ZM30 128V118l4 -4 4 4v10ZM160 128V120h8v-4h4v4h6v8ZM180 128V116l5 -5 5 5v12Z';
  const lands = [[-6, 40], [34, 74], [74, 126], [126, 166], [166, 206]];
  return svg(defs5(), [
    rect('url(#sky)'),
    ...FIVE.map((c, i) => `<circle cx="${cx}" cy="${cy}" r="${20 + i * 11}" fill="none" stroke="${c}" stroke-width="3.6" opacity=".5" filter="url(#glow)"/><circle cx="${cx}" cy="${cy}" r="${20 + i * 11}" fill="none" stroke="${c}" stroke-width="1.4"/>`),
    pool('m', cx, cy, 100, '#fff8e8', 0.35), rays(cx, cy, 76, 130, 30, '#fff8e8', 0.6, 0.3), path(star(cx, cy, 18), 'none', 'stroke="#ffffff" stroke-width="1"'), circ(cx, cy, 6, '#ffffff', 'filter="url(#soft)"'),
    ...FIVE.map((c, i) => { const lx = (lands[i][0] + lands[i][1]) / 2; return beam(cx + (lx - cx) * 0.2, cy + 30, lx, 122, 2, 14, c, 0.4); }), beam(cx, cy + 10, cx, 62, 2, 3, '#ffffff', 0.7),
    ridge(R, 104, 4, 5, '#2a2440'), ground(116, '#1a1828'),
    ...lands.map(([x0, x1], i) => path(`M${x0} 116H${x1}V146H${x0}Z`, FIVE[i], 'opacity=".22"')),
    `<ellipse cx="100" cy="126" rx="90" ry="10" fill="none" stroke="#fff8e8" stroke-width="1" opacity=".5"/>`, pool('base', 100, 120, 40, '#fff8e8', 0.5),
    g('filter="url(#rim)"', [solid(tower + town), troop(R, 50, 84, 130, 5, SIL), troop(R, 116, 150, 130, 5, SIL), ...[0, 1, 2, 3, 4].map((i) => pine(8 + i * 46 + (i > 2 ? -6 : 0), 120, 10, SIL))]),
    path('M98 90h4v5h-4ZM98 102h4v5h-4ZM13 122h2v2h-2ZM163 122h2v2h-2Z', '#fff0c0'), circ(100, 60, 3, '#ffffff', 'filter="url(#soft)"'),
    ...FIVE.map((c, i) => sparkles(rng(97760 + i), 4, lands[i][0] + 6, 112, lands[i][1] - 6, 136, c, 2)),
    sparkles(R, 16, 0, 0, 200, 110, '#ffffff', 2), specks(R, 40, 0, 0, 200, 136, '#fff8e8', 0.3, 1),
  ]);
}
