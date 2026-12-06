// Artifacts, part 3: red and green, one crafted object or machine per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, grass, smooth, rimFilter, rng, between, r1, moon, sparkle, solid, blobPath, flame, fern } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, stroke, beam, rays, sparkles } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), lin('lava', [[0, '#fff2b0'], [0.4, '#ffb03a'], [1, '#d8300e']]), ...extra];
const defsR = (extra) => base([[0, '#1a0406'], [0.55, '#7a1a0e'], [1, '#ff9a3a']], '#ffc890', extra);
const defsRN = (extra) => base([[0, '#0a0204'], [0.6, '#3a0a0a'], [1, '#c8401a']], '#ffb070', extra);
const defsG = (extra) => base([[0, '#0c2414'], [0.55, '#3e6e30'], [1, '#e8d890']], '#f4ffc8', extra);
const defsGN = (extra) => base([[0, '#04120a'], [0.6, '#1a3e22'], [1, '#8a9a4a']], '#e0ffb0', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const lit = (kids) => g('filter="url(#rim)"', kids);

const BRASS = '#e8b060', EMBER = '#ffb050', GOLD = '#ffe08a', LEAFG = '#b8e870';
const trim = (d, color, w = 0.7, op = 0.85) => stroke(d, w, color, `opacity="${op}"`);
const rivets = (pts, color = BRASS, r = 0.8) => pts.map(([x, y]) => circ(x, y, r, color)).join('');
const gem = (x, y, r, color) => circ(x, y, r * 2.6, color, 'opacity=".4" filter="url(#glow)"') + circ(x, y, r, color) + circ(x - r * 0.3, y - r * 0.3, r * 0.35, '#ffffff');
const ring = (x, y, r) => blobPath(x, y, r);
const spokes = (x, y, r0, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return `M${r1(x + Math.cos(a) * r0)} ${r1(y + Math.sin(a) * r0)}L${r1(x + Math.cos(a) * r)} ${r1(y + Math.sin(a) * r)}`; }).join('');
/** A spoked wheel: rim ring, hub and spokes, as one evenodd silhouette plus spoke strokes. */
const wheel = (x, y, r, n = 8) => path(ring(x, y, r) + ring(x, y, r * 0.78), SIL, 'fill-rule="evenodd"') + stroke(spokes(x, y, r * 0.2, r * 0.8, n), r * 0.12) + circ(x, y, r * 0.24, SIL);
/** A tiny soldier for scale: helmeted head, shoulders, legs, a spear and a round shield. */
const soldier = (x, y, h, d = 1) => {
  const u = h / 8, top = y - h;
  return `M${r1(x - u)} ${r1(top + 2 * u)}h${r1(2 * u)}l${r1(0.3 * u)} ${r1(3 * u)}h${r1(-2.6 * u)}Z` +
    `M${r1(x - u * 0.9)} ${r1(top + 5 * u)}h${r1(u * 0.8)}l${r1(-0.2 * u)} ${r1(3 * u)}h${r1(-0.8 * u)}ZM${r1(x + u * 0.1)} ${r1(top + 5 * u)}h${r1(u * 0.8)}l${r1(0.2 * u)} ${r1(3 * u)}h${r1(-0.8 * u)}Z` +
    blobPath(x, top + 1.2 * u, 0.85 * u) + `M${r1(x - 1.2 * u)} ${r1(top + 1.2 * u)}h${r1(2.4 * u)}v${r1(0.4 * u)}h${r1(-2.4 * u)}ZM${r1(x - 0.35 * u)} ${r1(top + 0.5 * u)}l${r1(0.35 * u)} ${r1(-0.8 * u)}l${r1(0.35 * u)} ${r1(0.8 * u)}Z` +
    `M${r1(x + d * 1.6 * u - 0.25 * u)} ${r1(y)}V${r1(top - 1.5 * u)}h${r1(0.5 * u)}V${r1(y)}ZM${r1(x + d * 1.6 * u - 0.6 * u)} ${r1(top - 1.5 * u)}l${r1(0.6 * u)} ${r1(-1.6 * u)}l${r1(0.6 * u)} ${r1(1.6 * u)}Z` +
    blobPath(x - d * 1.0 * u, top + 3.6 * u, 1.5 * u);
};
const soldiers = (list, fill = SIL) => solid(list.map(([x, y, h, d]) => soldier(x, y, h, d)).join(''), fill);
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
/** Leaves scattered along a polyline, alternating sides. */
const leavesAlong = (R, pts, n, s, spread = 1) => { let d = ''; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * (pts.length - 1), k = Math.floor(t), f = t - k, a = pts[k], b = pts[Math.min(k + 1, pts.length - 1)]; const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, dir = Math.atan2(b[1] - a[1], b[0] - a[0]); d += leaf(x, y, s * between(R, 0.7, 1.1), dir + (i % 2 ? 1 : -1) * between(R, 0.7, 1.3) * spread); } return d; };
/** A ragged leafy canopy: a crowd of leaves around a centre, never a round blob. */
const canopy = (R, x, y, rx, ry, n, s) => { let d = ''; for (let i = 0; i < n; i++) { const a = between(R, 0, Math.PI * 2), k = Math.sqrt(R()); const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; d += leaf(px, py, s * between(R, 0.7, 1.2), a + between(R, -0.6, 0.6)); } return d; };
/** A forked branch: a main tapered limb with side twigs. */
const branch = (pts, twigs = []) => taper(pts) + twigs.map((t) => taper(t)).join('');
/** Flying sparks: short bright streaks leaving (x, y) between angles a0..a1 (degrees). */
const sparkShower = (R, x, y, n, a0, a1, d0, d1, color = '#ffd27a') => { let s = ''; for (let i = 0; i < n; i++) { const a = (between(R, a0, a1) * Math.PI) / 180, d = between(R, d0, d1), L = between(R, 2, 6); const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; s += `M${r1(px)} ${r1(py)}l${r1(Math.cos(a) * L)} ${r1(Math.sin(a) * L)}`; } return stroke(s, 1.6, color, 'opacity=".55" filter="url(#glow)"') + stroke(s, 0.6, '#fff6d0'); };
const smoke = (pts, fill = '#3a2a2a', op = 0.6) => path(pts.map(([x, y, s]) => cloud(x, y, s)).join(''), fill, `opacity="${op}" filter="url(#smoke)"`);

/* ------------------------------------------------------------------ red */

/** R artifact 1: a fist reaching in from the edge strikes a curled steel fire-striker across a jagged flint, a shower of sparks raining onto a tinder nest that is just catching flame. */
export function ar1() {
  const R = rng(130101);
  const flint = 'M64 94L68 80L78 70L86 67L94 72L98 84L92 94Z';
  const rock = smooth([[44, 122], [48, 104], [60, 94], [80, 92], [100, 94], [112, 104], [116, 122]]);
  const striker = 'M84 54Q76 55 77 61Q79 67 87 64.5L124 56Q132 53 130 47Q127 41 121 45';
  const arm = taper([[114, 50, 10], [150, 30, 11.5], [212, 0, 13]]);
  const fist = smooth([[103, 50], [106, 46], [114, 45], [118, 48], [119, 56], [116, 61], [106, 61.4], [102, 57]]) + taper([[104.5, 51, 3.4], [101.5, 56, 2.8], [103, 60.5, 2.2]]);
  const creases = 'M107 55Q106 58 107.4 61M110.4 54.6Q109.6 58 110.8 61M113.8 54.4Q113 58 114.2 61M106 52.6Q111 51.4 117 53M131.1 33.8L136.9 44.2M139.1 29.3L144.9 39.7';
  const nest = smooth([[28, 120], [30, 112], [40, 108], [54, 108], [62, 112], [62, 120]]);
  const twigs = 'M26 112l12 -4M36 108l-6 -5M56 108l8 -5M60 112l8 -1M44 108l2 -6';
  return svg(defsRN(), [
    rect('url(#sky)'), peaks(R, 112, 8, 22, 6, '#2a0a0a', 'opacity=".8"'), ...[150, 166, 184].map((x, i) => pine(x, 116, 22 + i * 4, '#1a0606')),
    pool('strike', 86, 66, 46, '#ff9a3a', 0.6), pool('tinder', 46, 108, 22, '#ff7a2a', 0.6),
    ground(118, '#160404'),
    `<g transform="translate(86 67) scale(1.3) translate(-86 -67)">${lit([path(rock, SIL), path(flint, SIL)])}${trim('M72 80L84 70M78 88L92 76', '#ffb070', 0.5, 0.5)}</g>`,
    `<g transform="translate(86 67) scale(1.6) translate(-86 -67)">${lit([stroke(striker, 4.2), path(arm, SIL), path(fist, SIL)])}${trim('M89 63.6L101 61', '#ffd0a0', 0.6, 0.8)}${trim(creases, '#ffb070', 0.45, 0.65)}</g>`,
    `<g transform="translate(46 118) scale(1.5) translate(-46 -118)">${lit([path(nest, SIL), stroke(twigs, 1.2)])}</g>`,
    sparkShower(R, 86, 67, 50, 110, 170, 4, 50), sparkShower(R, 86, 67, 12, 190, 250, 3, 18),
    circ(86, 67, 5, '#fff2c0', 'filter="url(#glow)"'), path(sparkle(86, 67, 6), '#ffffff'),
    path(flames(R, 5, 36, 56, 106, 7, 16, 4, 7), 'url(#fire)'), path(flame(46, 106, 4, 10, 0), '#fff6c4'),
    specks(R, 18, 20, 70, 100, 116, EMBER, 0.3, 0.9),
  ]);
}

/** R artifact 2: a riveted iron goblin bomb with a crude grinning face daubed on it and a crooked sputtering fuse, sitting on a powder keg in a fire-lit goblin cave. */
export function ar2() {
  const R = rng(130102);
  const cx = 98, cy = 74, r = 26;
  const bomb = blobPath(cx, cy, r) + 'M110 44L120 40L126 50L117 55Z' + taper([[122, 44, 2.2], [130, 34, 2], [128, 24, 1.8], [138, 16, 1.6]]) +
    [0, 1, 2, 3, 4, 5].map((i) => { const a = -2.4 + i * 0.95, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; return `M${r1(x + Math.cos(a + 1.6) * 3)} ${r1(y + Math.sin(a + 1.6) * 3)}L${r1(cx + Math.cos(a) * (r + 7))} ${r1(cy + Math.sin(a) * (r + 7))}L${r1(x + Math.cos(a - 1.6) * 3)} ${r1(y + Math.sin(a - 1.6) * 3)}Z`; }).join('');
  const keg = smooth([[62, 104], [60, 116], [62, 128], [134, 128], [136, 116], [134, 104]]);
  const kegs = smooth([[4, 128], [2, 110], [6, 94], [34, 94], [38, 110], [36, 128]]) + smooth([[160, 128], [158, 112], [162, 98], [190, 98], [194, 112], [192, 128]]);
  const cave = 'M-6 -2H206V18L196 30L190 18L180 26L172 12L160 20L150 8L136 16L124 6L110 14L96 4L84 14L70 6L58 18L46 10L34 22L24 12L12 28L4 14L-6 24Z';
  const face = `M${cx - 14} ${cy - 6}l6 -4 3 5ZM${cx + 6} ${cy - 8}l7 -2 1 6ZM${cx - 16} ${cy + 6}l5 6 4 -4 4 6 4 -5 4 6 4 -6 4 4 3 -7`;
  return svg(defsR(), [
    rect('url(#sky)'), pool('fire', 100, 80, 90, '#ff7a2a', 0.5), path(cave, '#140404'),
    g('opacity=".5"', [path('M150 96L160 60L170 96ZM26 96L34 72L42 96Z', '#2a0808')]),
    ground(126, '#120404'), path('M-6 128H206V146H-6Z', '#0a0202'),
    lit([path(bomb, SIL), path(keg, SIL), path(kegs, SIL)]),
    trim(`M${cx - r + 2} ${cy + 4}Q${cx} ${cy + 12} ${cx + r - 2} ${cy + 4}M${cx - 6} ${cy - r + 1}Q${cx - 14} ${cy} ${cx - 6} ${cy + r - 1}`, '#a06a40', 0.9, 0.55),
    rivets([[cx - 20, cy + 8], [cx - 10, cy + 12], [cx + 10, cy + 12], [cx + 20, cy + 8], [cx - 9, cy - 16], [cx - 11, cy - 4], [cx - 10, cy + 20]], '#c88a50', 0.9),
    trim('M62 110H134M61 122H135M6 102H36M4 118H38M160 106H192M159 120H193', '#a06a40', 1, 0.6), trim('M96 104V128M76 104V128M116 104V128', '#5a3a20', 0.6, 0.6),
    stroke(face, 2.6, '#ff6a1a', 'opacity=".5" filter="url(#glow)"'), path(`M${cx - 14} ${cy - 6}l6 -4 3 5ZM${cx + 6} ${cy - 8}l7 -2 1 6Z`, '#ffb040'), stroke(`M${cx - 16} ${cy + 6}l5 6 4 -4 4 6 4 -5 4 6 4 -6 4 4 3 -7`, 1.2, '#ffb040'),
    path('M90 118l-6 6M98 116l2 6M18 112l6 4', 'none', 'stroke="#ffb040" stroke-width="1.2" opacity=".6"'),
    circ(139, 15, 6, '#ffb040', 'filter="url(#glow)"'), sparkShower(R, 139, 15, 18, 0, 360, 1, 10), path(sparkle(139, 15, 5), '#ffffff'),
    specks(R, 22, 0, 30, 200, 120, EMBER, 0.3, 0.9),
  ]);
}

/** R artifact 3: a massive war hammer lying diagonally across a volcanic crag, its wide iron-ringed block head carved with a small glowing rune and its long wrapped handle ending in a round pommel, before a volcano pouring out a plume of fire and smoke. */
export function ar3() {
  const R = rng(130103);
  const head = 'M51 67H69V113H51Z' + 'M49 74H71V80H49ZM49 100H71V106H49Z';
  const haft = 'M68 87H150V93H68Z' + blobPath(153, 90, 4.2);
  const crag = smooth([[18, 140], [24, 110], [44, 99], [68, 101], [100, 108], [140, 112], [176, 114], [192, 140]]);
  const jets = [[-3, 22], [0, 34], [3, 26]].map(([dx, h]) => flame(172 + dx, 57, 5, h, dx * 0.6)).join('');
  const bombs = 'M164 40Q156 34 150 46M180 36Q190 30 194 44M168 30Q160 20 152 30';
  return svg(defsR(), [
    rect('url(#sky)'), rays(80, 76, 20, 130, 22, '#ffc070', 1.2, 0.22),
    smoke([[180, 2, 30], [158, 6, 22], [176, 14, 24], [170, 26, 18], [174, 36, 12]], '#2a1212', 0.9),
    path(cloud(174, 34, 12) + cloud(170, 24, 16) + cloud(176, 12, 18), '#ff6a1a', 'opacity=".45" filter="url(#smoke)"'),
    path('M146 106L166 58L178 56L200 106Z', '#3a0c08'), pool('erupt', 172, 50, 30, '#ffb040', 0.85),
    path(jets, 'url(#fire)'), path(flame(172, 56, 3, 16, 0), '#fff2b0'),
    stroke(bombs, 1.4, '#ff9a3a', 'stroke-dasharray="2 2.4" opacity=".8"'), circ(150, 46, 1.4, '#ffd070'), circ(194, 44, 1.4, '#ffd070'), circ(152, 30, 1.2, '#ffd070'),
    stroke('M178 58Q182 78 188 106M168 60Q164 82 158 106', 1.6, '#ff8a2a', 'opacity=".85"'),
    pool('h', 80, 84, 60, '#ff9a3a', 0.45),
    peaks(R, 112, 6, 18, 6, '#200606'), ground(126, '#120404'),
    lit([path(crag, SIL)]),
    `<g transform="rotate(20 100 90)">${lit([path(haft, SIL), path(head, SIL)])}` +
      trim('M49 74H71M49 80H71M49 100H71M49 106H71', '#e8a060', 0.7, 0.75) + rivets([[52, 77], [60, 77], [68, 77], [52, 103], [60, 103], [68, 103]], '#ffc080', 0.7) +
      trim('M51 67.4H69M51 112.6H69', '#ffd0a0', 0.8, 0.8) +
      trim('M76 87L80 93M82 87L86 93M88 87L92 93M94 87L98 93M100 87L104 93M106 87L110 93M112 87L116 93M118 87L122 93', '#c88050', 0.6, 0.7) +
      stroke('M57 86L60 90L57 94M63 86L60 90L63 94M60 85V95', 2.4, '#ff7a1a', 'opacity=".6" filter="url(#glow)"') + stroke('M57 86L60 90L57 94M63 86L60 90L63 94M60 85V95', 0.8, '#ffe0a0') +
      gem(153, 90, 1.4, '#ff8a2a') + `</g>`,
    stroke('M40 120l8 6 6 -3M120 118l-6 8', 1, '#ff6a1a', 'opacity=".7"'),
    specks(R, 30, 0, 0, 200, 110, EMBER, 0.3, 1),
  ]);
}

/** R artifact 4: a heavy forge anvil on an oak stump with a red-hot blade glowing on its face and a hammer stood beside it, sparks flying before the roaring mouth of a stone forge. */
export function ar4() {
  const R = rng(130104);
  const anvil = 'M60 66H148V76L140 80Q124 82 120 90V98L136 104V110H70V104L86 98V90Q82 82 66 80Q48 78 32 70Q48 67 60 66Z';
  const stump = smooth([[70, 110, 0], [68, 124], [64, 132], [142, 132], [138, 124], [136, 110, 0]]);
  const hammer = 'M136 52H156V64H136Z' + taper([[146, 52, 3], [152, 34, 2.8], [158, 16, 2.6]]);
  const forge = 'M-6 30H54V118H-6Z';
  const tongs = taper([[20, 132, 1.6], [34, 112, 1.4], [44, 104, 1.2]]) + taper([[26, 132, 1.6], [36, 114, 1.4], [48, 106, 1.2]]);
  return svg(defsRN(), [
    rect('url(#sky)'), path(forge, '#1e0806'), path('M-6 30L10 18H40L54 30Z', '#160604'), path('M16 18V-2H34V18Z', '#160604'),
    path('M4 118V74Q24 54 44 74V118Z', '#ffb040'), pool('mouth', 24, 96, 46, '#ff8a2a', 0.8), path(flames(R, 7, 8, 40, 118, 10, 30, 5, 9), 'url(#fire)'),
    trim('M-6 44H54M-6 60H18M30 60H54M8 30V44M30 30V44M44 44V60', '#3a1410', 0.8, 0.8),
    smoke([[30, -4, 20], [60, 6, 16]], '#2a1414', 0.5), g('opacity=".55"', [path('M172 30h3v40h-3ZM160 40h28v3h-28ZM164 43v12h3V43ZM180 43v18h3V43Z', '#240808')]),
    pool('hot', 104, 64, 50, '#ff9a3a', 0.5), ground(126, '#140404'),
    lit([path(anvil, SIL), path(stump, SIL), path(hammer, SIL), path(tongs, SIL)]),
    trim('M62 66.4H146', '#ffd0a0', 0.6, 0.7), trim('M84 116Q104 120 124 116M76 124Q104 128 132 124', '#5a2a18', 0.6, 0.6), trim('M136 52H156', '#ffc080', 0.5, 0.6),
    `<path d="M74 63.6L132 62.4L142 64.6L132 66.2L74 66.2Z" fill="#ffb040" filter="url(#glow)"/>`, path('M74 63.6L132 62.4L142 64.6L132 66.2L74 66.2Z', '#ffd070'), path('M80 64.4L134 63.6L140 64.6L134 65.2L80 65.4Z', '#fff4c0'),
    path('M66 63h8v4h-8Z', '#1a0604'),
    sparkShower(R, 120, 62, 40, 190, 350, 3, 40),
    specks(R, 20, 40, 0, 200, 110, EMBER, 0.3, 0.9),
  ]);
}

/** R artifact 5: a riveted iron furnace golem with twin smokestacks on its shoulders, fire roaring behind the grate of its belly door and its eye slit blazing, standing in a foundry. */
export function ar5() {
  const R = rng(130105);
  const body = 'M68 16H80V46H68ZM120 16H132V46H120Z' + 'M66 12H82V18H66ZM118 12H134V18H118Z' +
    smooth([[74, 40], [100, 34], [126, 40], [136, 64], [126, 92], [100, 98], [74, 92], [64, 64]]) +
    smooth([[89, 40, 0], [89, 29], [100, 22], [111, 29], [111, 40, 0]]) + blobPath(66, 46, 11) + blobPath(134, 46, 11) +
    taper([[64, 50, 12], [54, 72, 10], [52, 90, 10]]) + blobPath(54, 72, 5.4) + smooth([[42, 92], [52, 88], [62, 92], [63, 102], [52, 106], [42, 102]]) +
    taper([[136, 50, 12], [146, 72, 10], [148, 90, 10]]) + blobPath(146, 72, 5.4) + smooth([[138, 92], [148, 88], [158, 92], [158, 102], [148, 106], [137, 102]]) +
    'M80 94H120V104H80Z' + taper([[89, 102, 14], [86, 114, 11], [86, 124, 12]]) + 'M72 122H98V131H72Z' + taper([[111, 102, 14], [114, 114, 11], [114, 124, 12]]) + 'M102 122H128V131H102Z';
  const grate = Array.from({ length: 5 }, (_, i) => `M${92 + i * 4} 56V80`).join('') + 'M86 62H114M86 74H114';
  return svg(defsR(), [
    rect('url(#sky)'), g('opacity=".5"', [path('M0 40H30V126H0ZM170 30H200V126H170ZM6 40V20h8v20ZM180 30V8h8v22Z', '#2a0a08')]),
    path('M0 98H30V104H0ZM170 92H200V98H170Z', '#ff9a3a', 'opacity=".6"'),
    smoke([[74, 4, 18], [126, 2, 18], [100, -6, 22]], '#2e1a18', 0.7),
    ground(128, '#140404'), path('M-6 132H70M130 132H206', 'none', 'stroke="#ff8a2a" stroke-width="2.4" opacity=".7" filter="url(#glow)"'), path('M-6 132H70M130 132H206', 'none', 'stroke="#ffd070" stroke-width=".8"'),
    pool('core', 100, 68, 40, '#ff8a2a', 0.5),
    lit([solid(body)]),
    circ(100, 68, 15, '#ff9a3a'), `<circle cx="100" cy="68" r="15" fill="url(#fire)"/>`, path(flames(R, 5, 90, 110, 82, 10, 20, 4, 7), '#fff2b0', 'opacity=".8"'),
    stroke(grate, 1.6, SIL), `<circle cx="100" cy="68" r="15.6" fill="none" stroke="${SIL}" stroke-width="2.6"/>`, `<circle cx="100" cy="68" r="17.4" fill="none" stroke="${BRASS}" stroke-width=".7" opacity=".8"/>`,
    `<rect x="91" y="30" width="18" height="3.6" rx="1" fill="#ff7a1a" filter="url(#glow)"/><rect x="92" y="30.6" width="16" height="2.2" rx="1" fill="#ffe8a0"/>`,
    rivets([[76, 44], [124, 44], [70, 64], [130, 64], [76, 86], [124, 86], [66, 46], [134, 46], [54, 72], [146, 72], [84, 99], [116, 99]], BRASS, 0.9),
    trim('M74 41Q100 35 126 41M70 18H80M120 18H130', '#ffc080', 0.6, 0.6),
    path(flames(R, 3, 70, 78, 12, 6, 12, 3, 5) + flames(R, 3, 122, 130, 12, 6, 12, 3, 5), 'url(#fire)'),
    sparkShower(R, 74, 10, 10, 220, 320, 2, 16), sparkShower(R, 126, 10, 10, 220, 320, 2, 16),
    specks(R, 18, 0, 0, 200, 120, EMBER, 0.3, 0.9),
  ]);
}

/** R artifact 6: a great bronze cannon on a spoked-wheel carriage blasts a roaring gout of fire across the battlefield toward a distant castle, its tiny helmeted crew bracing beside it. */
export function ar6() {
  const R = rng(130106);
  const barrel = taper([[40, 92, 20], [70, 84, 17], [104, 74, 14], [128, 67, 13]]) + taper([[126, 67.6, 18], [134, 65.4, 18]]) + blobPath(37, 93, 9) + blobPath(29, 95, 3.4);
  const carriage = 'M30 100L88 86L96 100L92 108L34 112Z' + taper([[40, 106, 7], [10, 122, 5]]);
  const blast = smooth([[134, 58], [150, 46], [176, 36], [206, 30], [206, 74], [180, 72], [154, 76], [136, 72]]);
  return svg(defsR(), [
    rect('url(#sky)'), peaks(R, 110, 4, 12, 7, '#3a100a', 'opacity=".8"'),
    path('M160 110V92h4v-4h4v4h4V82l4 -5 4 5v10h4v-6h4v24Z', '#2a0a08'),
    ridge(R, 114, 2, 5, '#24080a'), ground(124, '#140404'),
    smoke([[150, 30, 24], [184, 22, 26], [124, 46, 16]], '#3a2a2a', 0.6),
    `<path d="${blast}" fill="#ff8a2a" opacity=".6" filter="url(#smoke)"/>`, path(blast, 'url(#fire)', 'opacity=".9"'),
    path(smooth([[136, 62], [156, 52], [186, 46], [206, 46], [206, 60], [180, 60], [152, 68]]), '#fff2b0', 'opacity=".85"'),
    pool('muz', 136, 66, 30, '#ffd070', 0.8),
    lit([solid(barrel), path(carriage, SIL), wheel(74, 106, 17, 10), soldiers([[16, 124, 17, 1], [104, 124, 16, -1]])]),
    trim('M56 79L56 97M86 72L88 88M120 62L122 76M131 58V76', '#ffc070', 0.9, 0.65), trim('M40 84Q80 76 128 61', '#ffd8a0', 0.6, 0.5),
    stroke('M78 104l-2 -6l4 2Z', 0.1), circ(74, 106, 2.6, BRASS),
    specks(R, 26, 120, 20, 206, 90, '#fff2b0', 0.4, 1.2), specks(R, 16, 0, 0, 200, 110, EMBER, 0.3, 0.8),
  ]);
}

/** R artifact 7: a colossal lava-forge siege engine on a row of iron wheels, furnaces blazing in its tiered tower and smokestacks belching, its crane tipping a crucible of lava onto a city wall where tiny soldiers flee. */
export function ar7() {
  const R = rng(130107);
  const engine = 'M14 98H150V108H14Z' + 'M24 98L34 62H128L138 98Z' + 'M46 62L52 34H106L112 62Z' + 'M60 34L64 20H94L98 34Z' +
    'M64 20V4H71V20ZM78 20V8H85V20Z' + 'M62 2H73V6H62ZM76 6H87V10H76Z' +
    taper([[100, 40, 6], [134, 36, 5], [166, 42, 4.4]]) + taper([[112, 60, 4.4], [140, 44, 3.6]]) +
    'M157 50L177 50L174 64L160 64Z' + 'M22 98L10 92L14 86L28 92Z' + 'M144 98L156 92L160 98Z';
  const wall = 'M164 140V104h6v-4h5v4h6v-4h5v4h6v-4h5v4h9V140Z';
  const stream = 'M172 63Q178 72 176 82Q174 92 178 104L172 104Q170 92 170 82Q170 72 166 64Z';
  return svg(defsRN(), [
    rect('url(#sky)'), pool('city', 184, 104, 54, '#ff8a2a', 0.6), smoke([[30, 10, 30], [90, -4, 30], [150, 8, 26], [196, 30, 24]], '#2a1616', 0.7),
    peaks(R, 106, 6, 20, 6, '#2a0a08', 'opacity=".8"'),
    ground(122, '#120404'),
    `<path d="${stream}" fill="#ff8a2a" filter="url(#glow)"/>`,
    lit([solid(engine), ...[26, 48, 70, 92, 114, 136].map((x) => wheel(x, 114, 10, 8)), stroke('M161 42V50M173 42V50M166 42L161 50M168 42L173 50', 1), path(wall, SIL), soldiers([[184, 100, 6, 1], [196, 100, 6, -1], [152, 122, 7, -1], [158, 122, 6.5, 1]])]),
    path(stream, 'url(#lava)'), path('M166 104Q176 98 186 104Q190 110 182 112Q176 108 170 112Q162 110 166 104Z', '#ffb040'), pool('splash', 176, 104, 14, '#ffd070', 0.8),
    path('M158 52L176 52L174 58L160 58Z', '#ffb040', 'opacity=".8"'),
    ...[[40, 78], [60, 78], [80, 78], [100, 78], [120, 78]].map(([x, y]) => path(`M${x - 4} ${y + 12}V${y + 4}Q${x} ${y - 2} ${x + 4} ${y + 4}V${y + 12}Z`, '#ffb040') + pool(`f${x}`, x, y + 7, 10, '#ff8a2a', 0.6)).join(''),
    ...[[64, 46], [79, 46], [94, 46]].map(([x, y]) => path(`M${x - 3} ${y + 8}V${y + 3}Q${x} ${y - 1} ${x + 3} ${y + 3}V${y + 8}Z`, '#ffd070')).join(''),
    path('M70 26h18v3H70Z', '#ff7a1a', 'filter="url(#glow)"'), path('M71 26.6h16v1.6H71Z', '#ffe8a0'),
    trim('M24 98H138M34 62H128M52 34H106', '#ffb070', 0.6, 0.6), rivets([[20, 103], [40, 103], [60, 103], [80, 103], [100, 103], [120, 103], [140, 103]], BRASS, 0.9),
    path(flames(R, 2, 65, 70, 3, 4, 8, 3, 4) + flames(R, 2, 79, 84, 7, 4, 8, 3, 4), 'url(#fire)'),
    path(flames(R, 6, 166, 206, 102, 6, 16, 3, 6), 'url(#fire)', 'opacity=".85"'),
    specks(R, 28, 0, 0, 206, 120, EMBER, 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ green */

/** G artifact 1: a druid's drawstring leather seed pouch sitting open on a mossy stump, golden seeds glowing in its mouth and a few spilled seeds already sprouting tiny shoots. */
export function ag1() {
  const R = rng(130201);
  const pouch = smooth([[80, 96], [75, 84], [80, 72], [90, 64], [91, 58], [109, 58], [110, 64], [120, 72], [125, 84], [120, 96]]) +
    smooth([[88, 60], [86, 52], [90, 48], [94, 51], [98, 47], [102, 50], [106, 47], [110, 50], [114, 52], [112, 60]]) + 'M88 60H112V64H88Z' + taper([[110, 62, 1.4], [118, 68, 1.2], [120, 76, 1]]) + taper([[110, 62, 1.4], [114, 72, 1.2], [112, 80, 1]]) + blobPath(120, 78, 2) + blobPath(112, 82, 2);
  const stump = smooth([[52, 98], [54, 108], [50, 126], [44, 132], [156, 132], [150, 126], [146, 108], [148, 98], [100, 94]]) + 'M50 130L36 134L52 128ZM150 130L166 134L148 128Z';
  const shoots = [[64, 97], [134, 98], [142, 96]].map(([x, y], i) => taper([[x, y, 1.2], [x + (i - 1) * 1.5, y - 7, 0.8]]) + leaf(x + (i - 1) * 1.5, y - 6, 4, -2.4) + leaf(x + (i - 1) * 1.5, y - 6, 4, -0.7)).join('');
  return svg(defsG(), [
    rect('url(#sky)'), beam(150, -10, 100, 96, 10, 40, '#fff4c0', 0.22), beam(60, -10, 70, 96, 5, 18, '#fff4c0', 0.12),
    ...[[14, 104, 40], [34, 100, 30], [172, 100, 36], [194, 104, 44]].map(([x, y, h]) => pine(x, y, h, '#1e3a1e')),
    ridge(R, 100, 2, 5, '#2a4a24'), pool('p', 100, 70, 50, '#ffe890', 0.45),
    ground(118, '#142614'), grass(R, 116, 132, 60, '#0e1e0e', 4, 9),
    lit([path(stump, SIL), path(pouch, SIL), path(shoots, SIL)]),
    trim('M56 98Q100 92 146 98', '#c8e890', 0.8, 0.6), trim('M70 108Q74 118 68 128M124 106Q130 116 128 128', '#5a7a3a', 0.6, 0.5),
    path(leaf(100, 88, 9, -1.57) + leaf(100, 84, 6, -2.3) + leaf(100, 84, 6, -0.85), 'none', `stroke="${GOLD}" stroke-width=".7" opacity=".8"`),
    trim('M88 62H112', '#d8b070', 0.7, 0.7),
    circ(100, 46, 10, '#ffe080', 'opacity=".6" filter="url(#glow)"'), rays(100, 44, 6, 22, 10, '#fff4c0', 0.8, 0.5), ...[[96, 49], [100, 47.6], [104, 49], [98, 46], [102, 45.4]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="1.1" fill="#fff0a0"/>`).join(''),
    ...[[64, 97], [72, 96], [128, 98], [134, 98], [142, 96]].map(([x, y]) => gem(x, y, 0.9, '#ffe070')).join(''),
    sparkles(R, 8, 80, 20, 120, 50, '#fff6c0', 2), specks(R, 26, 0, 10, 200, 110, '#f0ffb0', 0.3, 0.9),
  ]);
}

/** G artifact 2: an antler totem pole in a forest clearing at dusk, a great stag skull crowning the carved pole with its eye sockets glowing green, strings of beads and feathers hanging from its crossbar. */
export function ag2() {
  const R = rng(130202);
  const side = (d) => taper([[100 + d * 7, 34, 4], [100 + d * 18, 24, 3.4], [100 + d * 30, 18, 2.8], [100 + d * 40, 8, 2]]) +
    taper([[100 + d * 17, 25, 2.4], [100 + d * 16, 14, 1.8], [100 + d * 18, 6, 1.2]]) + taper([[100 + d * 27, 19, 2.2], [100 + d * 28, 9, 1.4]]) + taper([[100 + d * 32, 16, 2], [100 + d * 44, 18, 1.2]]) + taper([[100 + d * 12, 30, 2.2], [100 + d * 20, 34, 1.4]]);
  const skull = smooth([[90, 30], [100, 26], [110, 30], [112, 38], [108, 46], [104, 56], [100, 60], [96, 56], [92, 46], [88, 38]]);
  const pole = 'M96 56V130H104V56Z' + 'M93 70H107V74H93ZM93 92H107V96H93ZM94 110H106V114H94Z' + 'M74 64H126V68H74Z' + smooth([[84, 130], [86, 124], [96, 120], [104, 120], [114, 124], [116, 130]]);
  const strings = [78, 86, 114, 122].map((x, i) => `M${x} 68V${82 + (i % 2) * 6}`).join('');
  const feathers = [78, 86, 114, 122].map((x, i) => { const y = 82 + (i % 2) * 6; return smooth([[x, y], [x - 2, y + 5], [x, y + 11, 0], [x + 2, y + 5]]); }).join('');
  return svg(defsGN(), [
    rect('url(#sky)'), moon(160, 30, 9, '#fff0b0', 2.4), pool('g', 100, 40, 60, '#a8e870', 0.35),
    ...[[6, 110, 60], [22, 106, 48], [40, 110, 36], [160, 108, 40], [178, 110, 56], [196, 106, 46]].map(([x, y, h]) => pine(x, y, h, '#0e2412')),
    ridge(R, 112, 2, 5, '#142c16'), ground(126, '#0c1a0c'), grass(R, 124, 136, 50, '#08120a', 3, 8),
    lit([path(side(-1) + side(1), SIL), path(skull, SIL), path(pole, SIL), stroke(strings, 0.6), path(feathers, SIL)]),
    ...[[95, 39], [105, 39]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.2" fill="#8aff5a" opacity=".5" filter="url(#glow)"/><ellipse cx="${x}" cy="${y}" rx="1.8" ry="2.4" fill="#d8ffb0"/>`).join(''),
    path('M98.6 50l1.4 3 1.4 -3Z', '#0e2412'),
    ...[[78, 74], [78, 78], [86, 74], [86, 80], [114, 74], [114, 80], [122, 74], [122, 78]].map(([x, y]) => circ(x, y, 1.1, '#ffd070')).join(''),
    stroke('M96 80l4 4 4 -4M96 100l4 4 4 -4M96 84l4 4 4 -4', 0.7, LEAFG, 'opacity=".8"'),
    gem(100, 66, 1.6, '#8aff5a'),
    specks(R, 30, 0, 20, 200, 124, '#d8ff8a', 0.3, 1),
  ]);
}

/** G artifact 3: a living-wood longbow standing upright on a mossy rock, leaves sprouting along its limbs, roots climbing its lower tip and its string glowing gold, a quiver of arrows leaning beside it. */
export function ag3() {
  const R = rng(130203);
  const bowPts = [[106, 12, 1.4], [96, 22, 2.8], [88, 38, 3.6], [84, 54, 4.2], [83, 64, 6], [84, 74, 4.2], [88, 90, 3.6], [96, 106, 2.8], [106, 116, 1.4]];
  const bow = taper(bowPts) + taper([[106, 12, 1.4], [110, 10, 1.2], [112, 12, 1]]) + taper([[106, 116, 1.4], [110, 118, 1.2], [112, 116, 1]]);
  const rock = smooth([[72, 132], [76, 120], [92, 114], [118, 114], [132, 120], [136, 132]]);
  const roots = taper([[92, 118, 2], [96, 110, 1.6], [100, 106, 1.2]]) + taper([[112, 116, 1.8], [104, 110, 1.4], [99, 102, 1]]);
  const quiver = 'M124 116L142 72L150 75L134 119Z' + [0, 1, 2, 3].map((i) => taper([[143 + i * 2, 74 + i * 0.8, 0.8], [154 + i * 2.6, 48 + i * 2, 0.8]])).join('') + [0, 1, 2, 3].map((i) => { const x = 154 + i * 2.6, y = 48 + i * 2; return `M${r1(x)} ${r1(y)}l2 -6 -4 2Z`; }).join('');
  const lv = leavesAlong(R, bowPts.slice(0, 4), 6, 9) + leavesAlong(R, bowPts.slice(5), 6, 9);
  return svg(defsG(), [
    rect('url(#sky)'), rays(96, 64, 16, 120, 20, '#fff4c0', 1, 0.25), pool('b', 96, 64, 54, '#ffe890', 0.4),
    ...[[10, 110, 70], [30, 108, 50], [176, 110, 56], [194, 106, 70]].map(([x, y, h]) => pine(x, y, h, '#1e3a1e')),
    ridge(R, 112, 2, 5, '#24421e'), ground(124, '#142614'), grass(R, 122, 136, 50, '#0c1a0c', 4, 9), fern(40, 130, 22, -1.2, 0.1, '#0e1e0e'), fern(164, 132, 20, -2, -0.1, '#0e1e0e'),
    stroke('M106 12L106 116', 2.6, '#ffe070', 'opacity=".5" filter="url(#glow)"'),
    lit([path(bow, SIL), path(lv, SIL), path(rock, SIL), path(roots, SIL), solid(quiver)]),
    stroke('M106 12L106 116', 0.7, '#fff6c0'),
    trim('M81 60L86 62M81 64L86 66M81 68L86 70', '#d8e890', 0.6, 0.7), gem(83, 64, 1.2, '#b8ff70'),
    trim('M128 106L146 74', '#c8a060', 0.6, 0.5), trim('M80 120Q104 112 130 122', '#a8d870', 0.8, 0.55),
    sparkles(R, 6, 70, 20, 130, 100, '#fff6c0', 2), specks(R, 26, 0, 0, 200, 120, '#f0ffb0', 0.3, 0.9),
  ]);
}

/** G artifact 4: an iron birdcage hanging from a great oak bough, living branches grafted into its bars and sprouting leaves and thorns, a glowing golden bloom growing inside it. */
export function ag4() {
  const R = rng(130204);
  const bars = [-24, -14, -5, 5, 14, 24].map((dx) => `M${100 + dx * 0.25} 32Q${100 + dx * 1.15} 40 ${100 + dx} 62V102`).join('');
  const frame = 'M70 100H130V106H70Z' + 'M76 106H124L116 112H84Z' + 'M98 112h4v6h-4Z' + 'M94 30H106V34H94Z' + 'M76 60H124V63H76Z';
  const bough = taper([[-6, 14, 12], [40, 10, 9], [100, 6, 7], [150, 12, 6], [206, 4, 5]]) + taper([[150, 12, 4], [170, 26, 2.4], [178, 34, 1.4]]) + taper([[40, 10, 4], [30, 26, 2.4], [24, 34, 1.4]]);
  const vine1 = [[76, 104], [78, 88], [74, 74], [80, 60], [86, 46], [96, 34]];
  const vine2 = [[124, 104], [120, 90], [126, 76], [120, 62], [112, 46], [104, 34]];
  const vines = taper(vine1.map(([x, y], i) => [x, y, 3 - i * 0.35])) + taper(vine2.map(([x, y], i) => [x, y, 3 - i * 0.35])) + leavesAlong(R, vine1, 7, 6.5) + leavesAlong(R, vine2, 7, 6.5) +
    [[78, 82], [76, 70], [124, 84], [122, 66]].map(([x, y], i) => `M${x} ${y - 1.4}l${i < 2 ? -4 : 4} -1l${i < 2 ? 4 : -4} 3Z`).join('') + leaf(100, 30, 7, -2.2) + leaf(100, 30, 7, -0.9);
  const stem = taper([[100, 100, 2.2], [98, 86, 1.8], [100, 76, 1.4]]) + leaf(99, 90, 7, -2.6) + leaf(99, 86, 7, -0.4);
  return svg(defsG(), [
    rect('url(#sky)'), beam(130, -10, 100, 120, 8, 40, '#fff4c0', 0.2), pool('in', 100, 72, 40, '#ffe070', 0.55),
    ...[[12, 120, 70], [34, 116, 46], [170, 116, 50], [192, 120, 74]].map(([x, y, h]) => pine(x, y, h, '#1e3a1e')),
    ridge(R, 120, 2, 5, '#24421e'), ground(130, '#142614'),
    lit([path(bough, SIL), path(canopy(R, 30, 6, 40, 8, 40, 9) + canopy(R, 170, 6, 40, 8, 40, 9), SIL), stroke('M100 6V12M100 30V24', 1.6), `<ellipse cx="100" cy="18" rx="2.2" ry="3.4" fill="none" stroke="${SIL}" stroke-width="1.4"/>`, `<ellipse cx="100" cy="25.6" rx="2.2" ry="3" fill="none" stroke="${SIL}" stroke-width="1.4"/>`]),
    path(stem, '#2a4a1e'),
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; return path(leaf(100, 74, 9, a), '#ffd860', 'opacity=".9"'); }).join(''), circ(100, 74, 9, '#fff0a0', 'opacity=".5" filter="url(#glow)"'), circ(100, 74, 3, '#ffffff'),
    lit([stroke(bars, 1.4), path(frame, SIL), path(vines, SIL), path(`M${100 - 6} 32Q100 22 ${100 + 6} 32Z`, SIL)]),
    trim('M70 100H130M76 60H124', BRASS, 0.5, 0.6),
    sparkles(R, 7, 80, 50, 120, 96, '#fff6c0', 1.8), specks(R, 24, 0, 30, 200, 124, '#f0ffb0', 0.3, 0.9),
  ]);
}

/** G artifact 5: a squat carved stone idol in a jungle ruin, thick vines and leaves wrapping its stepped headdress and broad face, its eyes glowing green under shafts of golden light. */
export function ag5() {
  const R = rng(130205);
  const idol = 'M58 32H142V26H130V18H70V26H58Z' + smooth([[66, 32, 0], [66, 70], [70, 88], [84, 94], [116, 94], [130, 88], [134, 70], [134, 32, 0]]) +
    'M56 46H66V70H56ZM134 46H144V70H134Z' + 'M76 94H124L134 120H66Z' + 'M52 120H148V132H52Z';
  const carve = 'M74 44Q86 38 96 44M104 44Q114 38 126 44M100 46V68M92 68Q100 74 108 68M82 78H118V86H82ZM90 78V86M100 78V86M110 78V86M72 26H128M60 52h4M136 52h4M80 102H120M84 110L90 102M116 110L110 102';
  const vineA = [[60, 132], [62, 112], [70, 96], [66, 78], [70, 58], [64, 40], [72, 22]];
  const vineB = [[146, 128], [140, 108], [132, 96], [138, 74], [130, 52], [138, 34], [126, 16]];
  const vineC = [[66, 40], [84, 32], [100, 30], [118, 34], [136, 40]];
  const vineD = [[70, 90], [86, 98], [108, 100], [130, 92]];
  const vines = (pts) => taper(pts.map(([x, y]) => [x, y, 2.6]));
  return svg(defsG(), [
    rect('url(#sky)'), beam(40, -10, 80, 130, 8, 26, '#fff4c0', 0.22), beam(150, -10, 120, 130, 6, 22, '#fff4c0', 0.18),
    g('opacity=".55"', [path('M4 120V60h10v-8h10v8h6V120ZM170 120V50h8v-6h12v6h8V120Z', '#1e3a1e')]),
    pool('idol', 100, 56, 64, '#e8f080', 0.35), ground(128, '#142614'),
    lit([path(idol, SIL)]),
    trim(carve, '#8a9a6a', 0.8, 0.7),
    ...[[85, 52], [115, 52]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.6" fill="#8aff5a" opacity=".55" filter="url(#glow)"/><path d="M${x - 6} ${y}Q${x} ${y - 4} ${x + 6} ${y}Q${x} ${y + 3.4} ${x - 6} ${y}Z" fill="#c8ff90"/>${circ(x, y, 1.4, '#ffffff')}`).join(''),
    g('fill="#16301a"', [path(vines(vineA) + vines(vineB) + vines(vineC) + vines(vineD))]),
    path(leavesAlong(R, vineA, 9, 7) + leavesAlong(R, vineB, 9, 7) + leavesAlong(R, vineC, 6, 6) + leavesAlong(R, vineD, 5, 6), '#2a5a24', 'stroke="#b8e870" stroke-width=".4" stroke-opacity=".7"'),
    lit([fern(20, 134, 34, -1.3, 0.12, SIL), fern(32, 134, 26, -0.9, 0.1, SIL), fern(180, 134, 34, -1.85, -0.12, SIL), fern(168, 134, 26, -2.2, -0.1, SIL)]),
    sparkles(R, 6, 40, 10, 160, 60, '#fff6c0', 2), specks(R, 30, 0, 0, 200, 126, '#f0ffb0', 0.3, 1),
  ]);
}

/** G artifact 6: a wooden treehouse walker striding through the forest on four jointed log legs with root feet, its lit cabin windows glowing, a rope ladder swinging and a leafy tree growing from its roof. */
export function ag6() {
  const R = rng(130206);
  const cabin = 'M72 44H128V70H72Z' + 'M66 46L100 28L134 46Z' + 'M74 70H126L118 80H82Z';
  const legs = taper([[82, 74, 7], [60, 60, 5.6], [46, 92, 4.6], [40, 122, 4.4]]) + blobPath(60, 60, 4) + blobPath(46, 92, 3.4) +
    taper([[92, 78, 7], [76, 90, 5.6], [74, 106, 4.6], [80, 124, 4.4]]) + blobPath(76, 90, 3.6) +
    taper([[118, 74, 7], [140, 58, 5.6], [156, 90, 4.6], [164, 122, 4.4]]) + blobPath(140, 58, 4) + blobPath(156, 90, 3.4) +
    taper([[108, 78, 7], [128, 88, 5.6], [134, 104, 4.6], [146, 110, 4.4]]) + blobPath(128, 88, 3.6);
  const feet = [[40, 124], [80, 126], [164, 124]].map(([x, y]) => taper([[x, y - 2, 3], [x - 7, y + 1, 1.4]]) + taper([[x, y - 2, 3], [x + 7, y + 1, 1.4]]) + taper([[x, y - 2, 3], [x, y + 2, 1.6]])).join('') + taper([[146, 110, 3], [152, 116, 1.4]]) + taper([[146, 110, 3], [154, 108, 1.4]]);
  const tree = taper([[112, 36, 5], [114, 24, 3.4], [116, 14, 2.4]]) + taper([[114, 26, 2], [124, 18, 1.2]]) + taper([[114, 22, 1.8], [104, 14, 1]]);
  const ladder = 'M84 80Q82 96 86 108M92 80Q90 96 94 108' + [86, 92, 98, 104].map((y) => `M${83 - (y - 80) * 0.02} ${y}H${91 - (y - 80) * 0.02}`).join('');
  return svg(defsG(), [
    rect('url(#sky)'), pool('sun', 150, 96, 60, '#ffe890', 0.45),
    ...[[8, 120, 30], [20, 122, 22], [60, 122, 26], [100, 124, 20], [124, 122, 28], [180, 122, 32], [196, 120, 24]].map(([x, y, h]) => pine(x, y, h, '#24421e')),
    ridge(R, 120, 2, 5, '#1e381c'), ground(126, '#142614'),
    lit([path(legs, SIL), path(feet, SIL), path(cabin, SIL), path(tree, SIL), path(canopy(R, 114, 14, 16, 9, 70, 6), SIL), stroke(ladder, 0.9)]),
    ...[[80, 50], [94, 50], [108, 54], [120, 50]].map(([x, y]) => `<rect x="${x - 3}" y="${y}" width="6" height="7" fill="#ffd070"/><rect x="${x - 5}" y="${y - 2}" width="10" height="11" fill="#ffc050" opacity=".35" filter="url(#glow)"/><path d="M${x} ${y}v7M${x - 3} ${y + 3.5}h6" stroke="${SIL}" stroke-width=".8"/>`).join(''),
    path('M96 34h8v6h-8Z', '#ffd070'),
    trim('M72 52H128M72 62H128M66 46L100 28L134 46', '#c8a060', 0.5, 0.5),
    path(leavesAlong(R, [[82, 74], [60, 60], [46, 92]], 4, 5) + leavesAlong(R, [[118, 74], [140, 58], [156, 90]], 4, 5), '#3a6a2a'),
    specks(R, 24, 0, 0, 200, 120, '#f0ffb0', 0.3, 0.9), path('M30 30q2 -2 4 0q2 -2 4 0M44 22q1.6 -1.6 3.2 0q1.6 -1.6 3.2 0', 'none', `stroke="${SIL}" stroke-width=".7"`),
  ]);
}

/** G artifact 8+: a colossal living-wood titan striding over the forest, trees growing from its shoulders and a crown of branches on its head, a golden world-seed blazing in its chest above tiny pines and a village. */
export function ag8() {
  const R = rng(130208);
  const body = smooth([[78, 34], [100, 30], [122, 34], [126, 56], [118, 78], [100, 82], [82, 78], [74, 56]]) +
    smooth([[92, 32, 0], [90, 20], [100, 13], [110, 20], [108, 32, 0]]) + blobPath(74, 38, 10) + blobPath(126, 38, 10) +
    taper([[72, 42, 11], [62, 60, 9], [56, 80, 8]]) + taper([[56, 80, 7], [50, 88, 2.4]]) + taper([[56, 80, 7], [58, 90, 2.4]]) + taper([[56, 80, 7], [64, 88, 2.2]]) +
    taper([[128, 42, 11], [140, 58, 9], [150, 76, 8]]) + taper([[150, 76, 7], [148, 86, 2.4]]) + taper([[150, 76, 7], [156, 84, 2.4]]) + taper([[150, 76, 7], [160, 78, 2.2]]) +
    taper([[90, 80, 14], [82, 102, 11], [72, 124, 10]]) + taper([[72, 124, 6], [60, 130, 2.4]]) + taper([[72, 124, 6], [70, 132, 2.4]]) + taper([[72, 124, 6], [80, 131, 2.2]]) +
    taper([[110, 80, 14], [120, 100, 11], [132, 118, 10]]) + taper([[132, 118, 6], [124, 126, 2.4]]) + taper([[132, 118, 6], [136, 128, 2.4]]) + taper([[132, 118, 6], [144, 124, 2.2]]) +
    taper([[94, 16, 2], [88, 8, 1.4], [82, 4, 0.8]]) + taper([[90, 10, 1.2], [90, 3, 0.6]]) + taper([[106, 16, 2], [112, 8, 1.4], [118, 4, 0.8]]) + taper([[110, 10, 1.2], [110, 3, 0.6]]) +
    taper([[72, 32, 3], [66, 20, 2.4], [64, 12, 1.6]]) + taper([[128, 32, 3], [134, 20, 2.4], [136, 12, 1.6]]);
  return svg(defsG(), [
    rect('url(#sky)'), pool('hz', 100, 130, 110, '#ffe890', 0.5), rays(100, 54, 20, 140, 24, '#fff4c0', 1, 0.2),
    path(cloud(24, 30, 26) + cloud(178, 24, 26), '#e8f0c0', 'opacity=".35" filter="url(#smoke)"'),
    lit([solid(body), path(canopy(R, 62, 14, 18, 10, 80, 6) + canopy(R, 138, 14, 18, 10, 80, 6), SIL)]),
    ...[[95, 22], [105, 22]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.4" fill="#b8ff70" filter="url(#glow)"/><ellipse cx="${x}" cy="${y}" rx="1.6" ry=".9" fill="#f0ffd0"/>`).join(''),
    trim('M84 40Q90 56 86 74M116 40Q110 56 114 74M100 32V44M64 56Q60 66 58 76M142 56Q146 66 148 72M86 96Q80 108 76 120M116 94Q122 106 128 114', '#a8c870', 0.6, 0.5),
    pool('seed', 100, 54, 26, '#ffe060', 0.9), `<ellipse cx="100" cy="54" rx="6" ry="8" fill="#fff0a0"/>`, `<ellipse cx="100" cy="54" rx="3" ry="4.4" fill="#ffffff"/>`,
    stroke('M100 46Q92 40 86 42M100 62Q108 68 114 66M94 52Q86 54 82 50M106 54Q114 52 118 56', 1.2, '#ffe070', 'opacity=".8"'),
    path(cloud(30, 78, 18) + cloud(172, 74, 20), '#e8f0c0', 'opacity=".45" filter="url(#soft)"'),
    ground(132, '#142614'),
    ...Array.from({ length: 22 }, (_, i) => pine(i * 9.6 - 2 + between(R, -2, 2), 134, between(R, 8, 14), '#0e2212')).join(''),
    path('M150 134v-6h4l3 -3 3 3v6ZM162 134v-5h3l2.5 -2.5 2.5 2.5v5ZM172 134v-7h4l3 -3 3 3v7Z', '#10220e'), ...[[152, 130], [164, 131], [175, 130]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1.4" fill="#ffd070"/>`).join(''),
    path('M30 50q2 -2 4 0q2 -2 4 0M160 44q2 -2 4 0q2 -2 4 0M42 58q1.6 -1.6 3.2 0q1.6 -1.6 3.2 0', 'none', `stroke="${SIL}" stroke-width=".7"`),
    specks(R, 30, 0, 0, 200, 126, '#f0ffb0', 0.3, 1),
  ]);
}
