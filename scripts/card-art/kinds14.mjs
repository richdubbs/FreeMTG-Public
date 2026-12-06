// Creature kinds, part 14: Mutants, Dinosaurs and Demons, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, eye, moon, pine, fern, blobPath, solid } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap, glyph } from './spellkit.mjs';
import { hero, shaft } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;

/* ------------------------------------------------------------------ shared parts */

/** A glowing patch on a creature's skin: a soft halo, a bright core and a white heart. */
const glowSpot = (x, y, r, color) => circ(x, y, r * 2.4, color, 'opacity=".35" filter="url(#glow)"') + circ(x, y, r, color) + circ(x, y, r * 0.42, '#ffffff', 'opacity=".85"');
/** A pointed crystal shard from (x, y) along deg degrees. */
const shard = (x, y, deg, len, w) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return `M${P(x - s * w, y + c * w)}L${P(x + c * len * 0.7 - s * w * 0.8, y + s * len * 0.7 + c * w * 0.8)}L${P(x + c * len, y + s * len)}L${P(x + c * len * 0.7 + s * w * 0.8, y + s * len * 0.7 - c * w * 0.8)}L${P(x + s * w, y - c * w)}Z`; };
/** Three hooked claws from (x, y), pointing toward dir (1 right, -1 left) and curling down. */
const clawFan = (x, y, dir, s = 1, down = 1) => [-1, 0, 1].map((k) => taper([[x, y + k * 1.4 * s, 1.4 * s], [x + dir * 3 * s, y + k * 2 * s + down * 1.2 * s, 0.9 * s], [x + dir * 4.6 * s, y + k * 2.4 * s + down * 3 * s, 0.2 * s]])).join('');
/** Curved horns sweeping up and out from the head of a biped. */
const hornsOn = (b, k = 1, out = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => taper([[hx + d * u * 0.35, hy - u * 0.35, u * 0.42], [hx + d * u * 0.95 * out * k, hy - u * 0.85 * k, u * 0.3], [hx + d * u * 1.1 * out * k, hy - u * 1.55 * k, u * 0.16], [hx + d * u * 0.8 * out * k, hy - u * 2.05 * k, u * 0.04]])).join(''); };
/** Goat legs for a demon: thigh forward to a knee, hock bent back, hoof on the ground. */
const goatLegs = (b, spread = 1) => { const u = b.unit, x = b.head[0], y = b.hipY, gy = b.ground; return [-1, 1].map((s) => { const kx = x + s * u * 0.9 * spread, hk = x + s * u * 1.0 * spread - s * u * 0.1, fx = x + s * u * 1.5 * spread; return taper([[x + s * u * 0.45, y, u * 1.15], [kx + s * u * 0.15, y + (gy - y) * 0.42, u * 0.78], [hk - s * u * 0.55, y + (gy - y) * 0.72, u * 0.5], [fx, gy - u * 0.25, u * 0.4]]) + `M${P(fx - u * 0.35, gy - u * 0.4)}L${P(fx + u * 0.45, gy - u * 0.4)}L${P(fx + s * u * 0.75, gy)}L${P(fx - s * u * 0.5, gy)}Z`; }).join(''); };
/** A clip that keeps only the upper body of a biped (down to just below the hips). */
const upperClip = (id, b) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath>`;
/** A barbed tail from (x, y) through the given bends, ending in an arrowhead barb. */
const barbTail = (pts) => { const [ex, ey] = pts[pts.length - 1], [px, py] = pts[pts.length - 2]; const a = Math.atan2(ey - py, ex - px), c = Math.cos(a), s = Math.sin(a); return taper(pts) + `M${P(ex - s * 3, ey + c * 3)}L${P(ex + c * 6, ey + s * 6)}L${P(ex + s * 3, ey - c * 3)}L${P(ex + c * 1.5, ey + s * 1.5)}Z`; };
/** A broad leaf fanned from (x, y) at angle a, length L. */
const leaf = (x, y, a, L, fill) => `<path d="M0 0Q${r1(L * 0.5)} ${r1(-L * 0.32)} ${L} 0Q${r1(L * 0.5)} ${r1(L * 0.32)} 0 0Z" fill="${fill}" transform="translate(${x} ${y}) rotate(${a})"/>`;
/** A jungle edge: palm-like fronds and ferns on both sides. */
const jungle = (fill, op = 0.75) => g(`opacity="${op}"`, [
  path('M14 126Q10 80 24 40M186 126Q192 84 176 44', 'none', `stroke="${fill}" stroke-width="3.4"`),
  ...[[24, 40, -160, 28], [24, 40, -110, 24], [24, 40, -40, 28], [24, 40, 10, 22], [176, 44, -170, 26], [176, 44, -80, 26], [176, 44, -20, 28], [176, 44, 170, 22]].map(([x, y, a, L]) => leaf(x, y, a, L, fill)),
]);
/** A small far herd animal or tree line marker for scale: a tiny long-necked silhouette. */
const tinySauro = (x, y, s, fill) => path(smooth([[x - 6 * s, y], [x - 4 * s, y - 3 * s], [x + 3 * s, y - 3.4 * s], [x + 5 * s, y - 7 * s], [x + 6.5 * s, y - 8 * s], [x + 6 * s, y - 2 * s], [x + 4 * s, y], [x + 3 * s, y + 2 * s, 0], [x + 2 * s, y], [x - 3 * s, y], [x - 3.5 * s, y + 2 * s, 0], [x - 4.5 * s, y], [x - 11 * s, y + 1.5 * s]]), fill);

/* ------------------------------------------------------------------ mutants */

/** White Mutant: a hulking four-armed mutant, glowing white crystals bursting from its shoulders and back, its upper arms raised and its extra lower arms hanging clawed, standing in the shining crater of a fallen star before a ruined temple at dawn. */
export function nmutantw() {
  const R = rng(51401);
  const b = hero(100, 124, 78, { build: 1.4, stance: 1.0, armL: [1.2, -0.4, 1.4, -1.9], armR: [1.2, -0.5, 1.5, -2.0] });
  const u = b.unit, [hx, hy] = b.head, x = b.head[0], sw = u * 1.15 * 1.4, sy = b.shoulderY;
  const lower = [-1, 1].map((s) => taper([[x + s * sw * 0.78, sy + u * 1.5, u * 0.55], [x + s * (sw + u * 0.8), sy + u * 2.2, u * 0.42], [x + s * (sw + u * 1.25), sy + u * 3.0, u * 0.32]]) + clawFan(x + s * (sw + u * 1.25), sy + u * 3.0, s, u * 0.28, 2)).join('');
  const upClaws = clawFan(b.hands.L[0], b.hands.L[1] - u * 0.2, -1, u * 0.3, -1) + clawFan(b.hands.R[0], b.hands.R[1] - u * 0.2, 1, u * 0.3, -1);
  const lump = blobPath(hx + u * 0.55, hy - u * 0.35, u * 0.42);
  const crystals = [[x - sw * 0.75, sy + u * 0.1, -125, u * 1.5, u * 0.32], [x - sw * 0.55, sy - u * 0.1, -100, u * 1.9, u * 0.34], [x - sw * 0.3, sy, -135, u * 1.1, u * 0.26], [x + sw * 0.4, sy - u * 0.1, -80, u * 1.7, u * 0.32], [x + sw * 0.7, sy + u * 0.05, -55, u * 1.3, u * 0.3], [x + sw * 0.55, sy + u * 0.1, -30, u * 0.9, u * 0.24]];
  const crys = crystals.map(([cx, cy, a, l, w]) => shard(cx, cy, a, l, w)).join('');
  const cols = [20, 40, 160, 182].map((cx, i) => `M${cx - 5} 112V${50 + (i % 2) * 14}h10V112Z`).join('') + 'M12 52h36v-5h-36ZM152 54h38v-5h-38Z';
  return svg(defs([[0, '#5a6aa0'], [0.4, '#e8b880'], [0.75, '#fff0c8'], [1, '#fffaf0']], '#fff6d8'), [
    rect('url(#sky)'), pool('sun', 100, 60, 90, '#fff4d0', 0.7), rays(100, 60, 20, 140, 28, '#fff6d8', 1.1, 0.3),
    path(cloud(36, 24, 26) + cloud(168, 18, 24), '#fff4e0', 'opacity=".5" filter="url(#soft)"'),
    path(cols, '#c8a880', 'opacity=".75"'), path('M28 112l-6 -8 4 -6M174 112l4 -10', 'none', 'stroke="#b8946a" stroke-width="2"'),
    path('M-6 108Q100 100 206 108V146H-6Z', '#d8b888'), pool('crater', 100, 122, 70, '#fff6c8', 0.75),
    path('M30 124Q100 106 170 124Q100 132 30 124Z', '#fff8e0', 'opacity=".8" filter="url(#soft)"'),
    ground(126, '#8a6a48'), path('M-6 132Q100 124 206 132V146H-6Z', '#5e4630'),
    g('filter="url(#rim)"', [fig(b), solid(lower + upClaws + lump)]),
    g('filter="url(#glow)" opacity=".7"', [path(crys, '#fff8e0')]), path(crys, '#fffaf0', 'opacity=".75"'),
    glowSpot(x - u * 0.4, sy + u * 1.4, u * 0.28, '#ffe8a0'), glowSpot(x + u * 0.5, b.waistY, u * 0.22, '#ffe8a0'),
    eye(hx + u * 0.15, hy, u * 0.18, '#fff2a0'), eye(hx - u * 0.3, hy - u * 0.05, u * 0.14, '#fff2a0'),
    specks(R, 30, 20, 30, 180, 120, '#fffbe8', 0.3, 1.1), sparkles(R, 6, 30, 20, 170, 100, '#ffffff', 1.8),
  ]);
}

/** Blue Mutant: a finned amphibious mutant with a spined fish-crested head, webbed claws and two tentacles writhing from its back, glowing gill slits, wading ashore from a stormy sea beside a broken glass tank. */
export function nmutantu() {
  const R = rng(51402);
  const b = hero(96, 122, 70, { build: 1.15, stance: 0.9, armL: [0.9, 0.9, 1.7, 1.6], armR: [1.2, 0.2, 2.1, -0.4] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const crest = smooth([[hx - u * 0.6, hy - u * 0.2], [hx - u * 1.4, hy - u * 0.9, 0], [hx - u * 0.7, hy - u * 0.9], [hx - u * 0.9, hy - u * 1.5, 0], [hx - u * 0.2, hy - u * 1.0], [hx - u * 0.1, hy - u * 1.5, 0], [hx + u * 0.4, hy - u * 0.8]]);
  const snout = smooth([[hx - u * 0.2, hy - u * 0.75], [hx + u * 0.7, hy - u * 0.6], [hx + u * 1.5, hy - u * 0.1], [hx + u * 1.7, hy + u * 0.15, 0], [hx + u * 0.9, hy + u * 0.2], [hx + u * 1.5, hy + u * 0.55, 0], [hx + u * 0.6, hy + u * 0.8], [hx - u * 0.2, hy + u * 0.7]]);
  const fins = [-1, 1].map((s) => smooth([[x + s * u * 1.3, sy + u * 1.0], [x + s * u * 2.2, sy + u * 1.6, 0], [x + s * u * 1.4, sy + u * 2.2]])).join('');
  const tent = (s, k) => taper([[x + s * u * 0.6, sy + u * 0.6, u * 0.55], [x + s * u * 2.0, sy - u * 0.8, u * 0.42], [x + s * u * 2.4, sy - u * (2.4 + k), u * 0.3], [x + s * u * 3.5, sy - u * (2.8 + k), u * 0.18], [x + s * u * 3.9, sy - u * (2.1 + k), u * 0.06]]);
  const web = clawFan(b.hands.L[0], b.hands.L[1], -1, u * 0.28, 1.4) + clawFan(b.hands.R[0], b.hands.R[1], 1, u * 0.3, -0.4);
  const tank = 'M150 122V70h28v52Z';
  const tankCrack = 'M150 70L156 64L160 74L166 62L172 72L178 66V70Z';
  const waves = Array.from({ length: 9 }, (_, i) => { const yy = 104 + i * 4, xx = between(R, -10, 170); return `M${P(xx, yy)}q8 -4 16 0q6 2 14 -1`; }).join('');
  return svg(defs([[0, '#04102a'], [0.5, '#1e4e8a'], [0.85, '#6ab0e0'], [1, '#bfe4ff']], '#bfeaff'), [
    rect('url(#sky)'), path(cloud(40, 14, 34) + cloud(140, 10, 30), '#0a1e40', 'opacity=".85" filter="url(#soft)"'),
    zap(bolt(176, 0, 164, 70, 14021, 6, 6), 0.9, '#8ac8ff', '#f0faff'), pool('flash', 164, 40, 50, '#9ad8ff', 0.4),
    path('M-6 96Q60 90 120 96T206 94V146H-6Z', '#164272'), path('M-6 108Q60 100 120 108T206 106V146H-6Z', '#0c2c52'),
    stroke(waves, 0.8, '#bfe8ff', 'opacity=".5"'),
    pool('tankglow', 164, 96, 30, '#7af0ff', 0.55), path(tank, '#2a7a9a', 'opacity=".45"'), stroke(`${tank}`, 1, '#bff4ff', 'opacity=".7"'), path(tankCrack, '#bff4ff', 'opacity=".6"'),
    pool('hero', 96, 76, 46, '#7ac8ff', 0.4),
    g('filter="url(#rim)"', [solid(tent(-1, 0) + tent(1, 0.6)), fig(b), solid(crest + snout + fins + web)]),
    path('M-6 116Q50 110 100 118T206 114V146H-6Z', '#0a2444', 'opacity=".92"'), stroke('M40 116q10 -3 20 0M100 118q12 -3 24 0', 0.8, '#d8f4ff', 'opacity=".7"'),
    ...[0, 1, 2].map((i) => stroke(`M${P(x - u * 0.5 + i * u * 0.35, sy + u * 0.8)}l${r1(u * 0.15)} ${r1(u * 0.6)}`, 0.9, '#7af0ff')),
    g('filter="url(#glow)"', [stroke(`M${P(x - u * 0.5, sy + u * 0.8)}h${r1(u * 1)}`, 1.2, '#7af0ff', 'opacity=".6"')]),
    eye(hx + u * 0.45, hy - u * 0.15, u * 0.2, '#9af8ff'),
    glowSpot(x + u * 2.4, sy - u * 2.4, u * 0.16, '#9af8ff'), glowSpot(x - u * 2.0, sy - u * 0.8, u * 0.16, '#9af8ff'),
    path(Array.from({ length: 30 }, () => { const xx = between(R, -10, 200), yy = between(R, -4, 96); return `M${P(xx, yy)}l-3 8`; }).join(''), 'none', 'stroke="#bfe0ff" stroke-width=".4" opacity=".35"'),
  ]);
}

/** Black Mutant: a hunched many-eyed mutant with a bloated tumorous back pulsing with violet light, a spiny ridge and one long clawed arm dragging through a toxic swamp under a sickly moon. */
export function nmutantb() {
  const R = rng(51403);
  const b = hero(92, 124, 66, { build: 1.2, stance: 1.1, armL: [0.9, 1.2, 1.5, 2.6], armR: [1.3, 1.0, 2.6, 2.4] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const hump = smooth([[x - u * 1.4, sy + u * 1.6], [x - u * 2.2, sy + u * 0.2], [x - u * 1.6, sy - u * 1.4], [x - u * 0.2, sy - u * 1.8], [x + u * 0.8, sy - u * 0.9], [x + u * 1.2, sy + u * 0.4], [x + u * 0.4, sy + u * 1.2]]);
  const spines = Array.from({ length: 7 }, (_, i) => { const t = i / 6, a = Math.PI * (1.05 + t * 0.75), cx = x - u * 0.6 + Math.cos(a) * u * 1.7, cy = sy + Math.sin(a) * u * 1.7 + u * 0.1; return taper([[cx, cy, u * 0.35], [cx + Math.cos(a) * u * 0.9, cy + Math.sin(a) * u * 0.9, u * 0.05]]); }).join('');
  const longArm = taper([[b.hands.R[0], b.hands.R[1], u * 0.4], [b.hands.R[0] + u * 0.9, b.hands.R[1] + u * 0.9, u * 0.3]]) + clawFan(b.hands.R[0] + u * 0.9, b.hands.R[1] + u * 0.9, 1, u * 0.38, 1.6) + clawFan(b.hands.L[0], b.hands.L[1], -1, u * 0.26, 1.6);
  const jaw = smooth([[hx + u * 0.2, hy + u * 0.2], [hx + u * 1.0, hy + u * 0.4], [hx + u * 0.9, hy + u * 0.9, 0], [hx + u * 0.1, hy + u * 0.8]]);
  const tumors = [[x - u * 1.2, sy - u * 0.6, u * 0.35], [x - u * 0.4, sy - u * 1.1, u * 0.28], [x - u * 1.6, sy + u * 0.6, u * 0.26], [x + u * 0.5, sy - u * 0.3, u * 0.2], [x - u * 0.2, b.waistY, u * 0.22]];
  return svg(defs([[0, '#06040c'], [0.55, '#2a1440'], [1, '#5a3a6a']], '#d0a8ff'), [
    rect('url(#sky)'), moon(150, 30, 10, '#d8e8b0', 3),
    path(cloud(60, 26, 22) + cloud(180, 50, 20), '#2a1a3a', 'opacity=".7" filter="url(#soft)"'),
    g('opacity=".8"', [path('M14 112V60l-6 -10M14 72l10 -12M14 84l-8 -6M186 112V56l6 -10M186 70l-10 -10', 'none', 'stroke="#1a0e24" stroke-width="3"')]),
    ridge(R, 104, 3, 6, '#1e1228'), ground(116, '#150c1c'),
    path('M10 124Q60 114 120 122T200 120Q160 132 100 132Q40 132 10 124Z', '#7aff6a', 'opacity=".28" filter="url(#soft)"'),
    path('M24 124Q70 118 120 124T190 122Q150 128 100 128Q50 129 24 124Z', '#9cff70', 'opacity=".45"'), pool('ooze', 100, 124, 60, '#8a5aff', 0.35),
    ...Array.from({ length: 8 }, () => circ(between(R, 30, 180), between(R, 120, 128), between(R, 0.6, 1.6), 'none', 'stroke="#c8ffa0" stroke-width=".5" opacity=".7"')),
    pool('hero', 92, 82, 44, '#a070ff', 0.45),
    g('filter="url(#rim)"', [solid(hump + spines + longArm + jaw), fig(b)]),
    ...tumors.map(([tx, ty, tr]) => glowSpot(tx, ty, tr, '#c890ff')),
    ...[[0.35, -0.2], [0.55, 0.05], [0.1, -0.35], [0.0, 0.05]].map(([dx, dy], i) => eye(hx + u * dx, hy + u * dy, u * (0.12 + (i % 2) * 0.04), '#d8ff80')),
    specks(R, 26, 10, 20, 190, 120, '#c8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** Red Mutant: a brute mutant with one hugely swollen arm ending in a crab-like pincer, bony horns sprouting from its skull and glowing orange cracks across its hide, roaring in a burning wasteland of ruined smokestacks. */
export function nmutantr() {
  const R = rng(51404);
  const b = hero(92, 126, 74, { build: 1.35, stance: 1.0, armL: [1.0, 0.6, 1.0, -0.8], armR: [1.0, 1.2, 1.5, 2.4] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const big = taper([[x + u * 1.4, sy + u * 0.2, u * 1.6], [x + u * 2.9, sy + u * 1.4, u * 1.55], [x + u * 3.4, sy + u * 2.9, u * 1.25]]);
  const cx = x + u * 3.5, cy = sy + u * 3.4;
  const pincer = smooth([[cx - u * 1.0, cy - u * 0.3], [cx + u * 0.8, cy - u * 0.4], [cx + u * 2.4, cy + u * 0.4], [cx + u * 3.0, cy + u * 1.5, 0], [cx + u * 1.6, cy + u * 1.0], [cx + u * 0.6, cy + u * 1.1]]) + smooth([[cx - u * 0.2, cy + u * 0.9], [cx + u * 1.0, cy + u * 1.6], [cx + u * 2.1, cy + u * 2.3, 0], [cx + u * 0.6, cy + u * 2.3], [cx - u * 0.8, cy + u * 1.4]]);
  const growths = taper([[hx - u * 0.3, hy - u * 0.6, u * 0.36], [hx - u * 0.6, hy - u * 1.4, u * 0.18], [hx - u * 0.4, hy - u * 1.9, u * 0.04]]) + taper([[hx + u * 0.2, hy - u * 0.75, u * 0.3], [hx + u * 0.6, hy - u * 1.5, u * 0.14], [hx + u * 1.1, hy - u * 1.7, u * 0.04]]) + taper([[hx + u * 0.55, hy - u * 0.4, u * 0.22], [hx + u * 1.1, hy - u * 0.8, u * 0.04]]);
  const shoulderSpikes = [0, 1, 2].map((i) => taper([[x + u * (1.5 + i * 0.6), sy - u * 0.2 + i * u * 0.3, u * 0.38], [x + u * (1.6 + i * 0.8), sy - u * (1.2 - i * 0.2), u * 0.04]])).join('');
  const jaw = smooth([[hx + u * 0.1, hy + u * 0.3], [hx + u * 0.9, hy + u * 0.2], [hx + u * 1.0, hy + u * 0.8, 0], [hx + u * 0.1, hy + u * 0.8]]);
  const fist = clawFan(b.hands.L[0], b.hands.L[1] - u * 0.2, -1, u * 0.3, -1);
  const cracks = `M${P(x + u * 1.6, sy + u * 0.4)}l${r1(u * 0.6)} ${r1(u * 0.5)}l${r1(-u * 0.2)} ${r1(u * 0.6)}l${r1(u * 0.8)} ${r1(u * 0.4)}M${P(x + u * 2.6, sy + u * 1.6)}l${r1(u * 0.2)} ${r1(u * 0.8)}l${r1(u * 0.6)} ${r1(u * 0.3)}M${P(x - u * 0.3, sy + u * 0.6)}l${r1(u * 0.4)} ${r1(u * 0.8)}l${r1(-u * 0.3)} ${r1(u * 0.6)}M${P(x + u * 0.4, b.waistY - u * 0.4)}l${r1(-u * 0.3)} ${r1(u * 0.7)}`;
  return svg(defs([[0, '#1a0404'], [0.45, '#6a1608'], [0.8, '#d0502a'], [1, '#ffa050']], '#ffcf90'), [
    rect('url(#sky)'), path(cloud(50, 16, 40) + cloud(170, 12, 44), '#3a0c08', 'opacity=".8" filter="url(#soft)"'),
    path('M18 112V48h8v64ZM40 112V60h6v52ZM164 112V40h9v72ZM182 112V58h6v54Z', '#3a120a'), path('M20 48q-4 -14 6 -26q6 -10 0 -24M166 40q-6 -14 4 -28', 'none', 'stroke="#2a0a06" stroke-width="7" opacity=".55" filter="url(#smoke)"'),
    path(flames(R, 8, 150, 196, 112, 10, 26, 4, 9), 'url(#fire)', 'opacity=".85"'), path(flames(R, 6, 4, 50, 112, 8, 20, 4, 8), 'url(#fire)', 'opacity=".8"'),
    ridge(R, 110, 3, 6, '#2a0c06'), ground(122, '#1e0806'),
    path('M-6 128Q100 120 206 128V146H-6Z', '#140504'), pool('lava', 100, 126, 60, '#ff6020', 0.4),
    pool('hero', 100, 80, 50, '#ff7a30', 0.4),
    g('filter="url(#rim)"', [fig(b), solid(big + pincer + growths + shoulderSpikes + jaw + fist)]),
    g('filter="url(#glow)"', [stroke(cracks, 1.6, '#ff7020', 'opacity=".8"')]), stroke(cracks, 0.7, '#ffd080'),
    glowSpot(x + u * 2.8, sy + u * 2.4, u * 0.25, '#ffb040'), glowSpot(cx + u * 0.6, cy + u * 0.3, u * 0.2, '#ffb040'),
    eye(hx + u * 0.3, hy - u * 0.1, u * 0.2, '#ffe060'),
    specks(R, 34, 0, 10, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/** Green Mutant: a four-legged jungle mutant with a bear's heavy body, a stag's twisted antlers, a spiked lizard tail and glowing green fungal growths along its back, prowling through steaming ferns. */
export function nmutantg() {
  const R = rng(51405);
  const body = smooth([[-26, 2], [-26, -12], [-12, -20], [6, -22], [16, -16], [20, -4], [12, 6], [-18, 6]])
    + smooth([[12, -12], [16, -19], [22, -22], [29, -21], [33, -16], [39, -14], [42, -11, 0], [38, -8], [30, -6], [17, -3]])
    + [[14, 2, 17], [5, 4, 7], [-8, 4, -9], [-18, 2, -20]].map(([x0, y0, x1]) => taper([[x0, y0, 8], [(x0 + x1) / 2, 12, 6], [x1, 20, 5.4]]) + `M${x1 - 3} 18h7q2.4 0 2.4 4h-9.4Z`).join('');
  const antler = (s) => taper([[22 + s, -21, 2.2], [20 + s * 2, -30, 1.6], [26 + s * 3, -38, 1.0], [24 + s * 4, -46, 0.3]]) + taper([[21 + s * 2, -29, 1.2], [14 + s, -34, 0.4]]) + taper([[25 + s * 3, -37, 1.0], [32 + s * 3, -42, 0.3]]);
  const tail = taper([[-24, -6, 9], [-36, -2, 6.4], [-46, 6, 4], [-52, 16, 1.2]]) + [0, 1, 2, 3].map((i) => { const tx = -30 - i * 6, ty = -6 + i * 4; return `M${P(tx - 2, ty)}l1 -4l3 3Z`; }).join('');
  const sx = 104, sy = 92, s = 1.55, Tx = (px) => sx + px * s, Ty = (py) => sy + py * s;
  const fungus = [[-16, -20, 2.4], [-6, -22, 3], [4, -23, 2.2], [-22, -15, 1.8], [10, -20, 1.6]];
  return svg(defs([[0, '#0e2a14'], [0.55, '#3a6a2a'], [1, '#c0c870']], '#e8ffb0'), [
    rect('url(#sky)'), path('M120 -2h16l26 148h-22Z', '#f0ffb0', 'opacity=".14"'), path('M60 -2h10l14 148h-14Z', '#f0ffb0', 'opacity=".1"'),
    jungle('#1a4a1c'), g('opacity=".6"', [path('M40 120Q50 94 70 86M150 120Q142 96 128 88', 'none', 'stroke="#1a4a1c" stroke-width="2"')]),
    path('M-6 118Q100 110 206 118V146H-6Z', '#1e3a16'),
    path('M0 110Q60 96 120 104T206 98', 'none', 'stroke="#d8ffb0" stroke-width="8" opacity=".12" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [`<g transform="translate(${sx} ${sy}) scale(${s})">${solid(body + antler(0) + antler(-6) + tail)}</g>`, fern(6, 140, 40, -1.25, 0.02, SIL, 11), fern(194, 140, 40, -1.9, -0.02, SIL, 11), ground(140, SIL)]),
    ...fungus.map(([fx, fy, fr]) => glowSpot(Tx(fx), Ty(fy), fr, '#b8ff60')),
    glowSpot(Tx(-2), Ty(-8), 1.4, '#b8ff60'),
    eye(Tx(31), Ty(-16), 1.3, '#ffe040'), eye(Tx(27), Ty(-18), 0.9, '#ffe040'),
    specks(R, 30, 10, 20, 190, 120, '#e8ffb0', 0.3, 1.1, 0.8),
  ]);
}

/** Multicolor Mutant: a twisted mutant whose left arm has become a crackling blue tentacle and whose right arm is a fiery bony blade, an extra eye glowing on its brow, standing where a blue lightning storm meets a red fire. */
export function nmutantm() {
  const R = rng(51406);
  const b = hero(100, 124, 74, { build: 1.25, stance: 1.0, armL: [1.0, 0.5, 1.4, 1.6], armR: [1.0, 0.5, 1.4, 1.6] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY, sw = u * 1.15 * 1.25;
  const tentL = taper([[x - sw, sy + u * 0.3, u * 0.75], [x - sw - u * 1.4, sy - u * 0.4, u * 0.6], [x - sw - u * 2.6, sy - u * 1.8, u * 0.45], [x - sw - u * 2.2, sy - u * 3.0, u * 0.3], [x - sw - u * 1.2, sy - u * 3.2, u * 0.16], [x - sw - u * 1.0, sy - u * 2.6, u * 0.05]]);
  const bladeR = taper([[x + sw, sy + u * 0.3, u * 0.75], [x + sw + u * 1.2, sy + u * 1.0, u * 0.6], [x + sw + u * 1.9, sy + u * 0.1, u * 0.5]]) + `M${P(x + sw + u * 1.6, sy + u * 0.4)}L${P(x + sw + u * 2.4, sy - u * 0.4)}L${P(x + sw + u * 4.4, sy - u * 3.4)}L${P(x + sw + u * 2.5, sy + u * 0.5)}Z`;
  const stubs = taper([[x - u * 0.2, sy - u * 0.0, u * 0.3], [x - u * 0.6, sy - u * 0.8, u * 0.05]]) + taper([[x + u * 0.5, sy - u * 0.0, u * 0.3], [x + u * 0.9, sy - u * 0.7, u * 0.05]]);
  const brow = smooth([[hx - u * 0.6, hy - u * 0.4], [hx - u * 0.2, hy - u * 1.1], [hx + u * 0.5, hy - u * 0.9], [hx + u * 0.6, hy - u * 0.3]]);
  const suckers = Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 7; return [x - sw - u * (0.6 + t * 1.8), sy + u * (0.2 - t * 3.0)]; });
  return svg(defs([[0, '#140a20'], [0.5, '#4a2a5a'], [1, '#c06040']], '#ffe0d0', [lin('split', [[0, '#1a5aa8', 0.85], [0.45, '#3a3a8a', 0.2], [0.55, '#a83a1a', 0.2], [1, '#e0601a', 0.85]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    pool('blue', 30, 50, 70, '#6ac0ff', 0.55), pool('red', 172, 70, 70, '#ff7a30', 0.6),
    zap(bolt(20, 0, 34, 80, 14061, 6, 6), 1, '#8ac8ff', '#f0faff'), zap(bolt(46, 0, 40, 46, 14062, 4, 5), 0.7, '#8ac8ff', '#f0faff'),
    path(flames(R, 9, 150, 204, 118, 12, 34, 4, 10), 'url(#fire)', 'opacity=".9"'),
    path('M-6 112Q60 104 100 110Q140 104 206 112V146H-6Z', '#1a1020'), ground(122, '#0e0812'),
    g('filter="url(#rim)"', [fig(b), solid(tentL + bladeR + stubs + brow)]),
    ...suckers.map(([sx2, sy2]) => circ(sx2, sy2, u * 0.12, '#bfe8ff')),
    g('filter="url(#glow)"', [stroke(`M${P(x - sw - u * 0.6, sy + u * 0.2)}Q${P(x - sw - u * 2.6, sy - u * 1.6)} ${P(x - sw - u * 1.4, sy - u * 3.1)}`, 1.2, '#7ac8ff', 'opacity=".8"')]),
    path(`M${P(x + sw + u * 2.4, sy - u * 0.2)}L${P(x + sw + u * 4.2, sy - u * 3.1)}L${P(x + sw + u * 2.6, sy + u * 0.3)}Z`, '#ff9a40', 'opacity=".75"'),
    glowSpot(x - u * 0.5, sy + u * 1.2, u * 0.25, '#7ac8ff'), glowSpot(x + u * 0.6, sy + u * 1.6, u * 0.25, '#ff9a40'),
    eye(hx, hy - u * 0.55, u * 0.22, '#ffffff'), eye(hx - u * 0.25, hy, u * 0.14, '#9ad8ff'), eye(hx + u * 0.25, hy, u * 0.14, '#ffb060'),
    specks(R, 20, 0, 10, 90, 120, '#bfe8ff', 0.3, 1), specks(R, 20, 110, 10, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/* ------------------------------------------------------------------ dinosaurs */

/** White Dinosaur: a towering long-necked sauropod strides across sunlit golden plains at dawn, its small head high against the sun, a far herd and tiny trees below for scale. */
export function ndinosaurw() {
  const R = rng(51411);
  const body = smooth([[52, 96], [58, 80], [80, 70], [108, 66], [124, 72], [130, 86], [122, 100], [96, 104], [66, 104]]);
  const neck = taper([[118, 76, 20], [132, 56, 13], [140, 38, 10], [146, 24, 8.5]]);
  const head = smooth([[140, 22], [146, 16], [154, 15], [162, 18], [166, 21, 0], [158, 24], [148, 26]]);
  const tail = taper([[60, 88, 18], [40, 96, 11], [22, 106, 5], [8, 112, 1]]);
  const legs = [[120, 92, 112, 11], [112, 94, 108, 9.5], [72, 96, 68, 12], [62, 96, 60, 10]].map(([x0, y0, x1, w]) => taper([[x0, y0, w * 1.3], [(x0 + x1) / 2 + 1, 112, w], [x1, 125, w * 0.95]]) + `M${r1(x1 - w * 0.6)} 124h${r1(w * 1.4)}q1 3 0 3h${r1(-w * 1.4)}Z`).join('');
  return svg(defs([[0, '#4a5a90'], [0.4, '#e0a870'], [0.75, '#ffd890'], [1, '#fff4d8']], '#fff2c8'), [
    rect('url(#sky)'), pool('sun', 152, 30, 80, '#fff2c0', 0.85), circ(152, 30, 14, '#fffbe8', 'filter="url(#soft)"'), rays(152, 30, 18, 150, 28, '#fff4c8', 1.2, 0.3),
    path(cloud(40, 30, 28) + cloud(96, 18, 22), '#fff0d8', 'opacity=".55" filter="url(#soft)"'),
    path('M-6 104Q60 96 120 102T206 98V146H-6Z', '#d8b07a'),
    tinySauro(28, 102, 0.9, '#a88060'), tinySauro(40, 103, 0.7, '#a88060'), tinySauro(180, 100, 0.8, '#a88060'),
    path([16, 54, 176, 190].map((tx) => `M${tx} 104v-6`).join(''), 'none', 'stroke="#8a6448" stroke-width="1"'), path([16, 54, 176, 190].map((tx) => blobPath(tx, 97, 3)).join(''), '#8a6448'),
    path('M-6 114Q60 108 120 114T206 110V146H-6Z', '#a87a48'), path('M-6 126Q100 118 206 128V146H-6Z', '#5e3e22'),
    pool('hero', 100, 80, 56, '#fff0c0', 0.35),
    g('filter="url(#rim)"', [solid(tail + legs + body + neck + head)]),
    eye(156, 18, 1.1, '#fff2a0'),
    path(Array.from({ length: 30 }, () => { const xx = between(R, -4, 204), yy = between(R, 116, 136); return `M${P(xx, yy)}q1 -4 0 -${r1(between(R, 3, 6))}`; }).join(''), 'none', 'stroke="#ffe0a0" stroke-width=".6" opacity=".55"'),
    specks(R, 30, 0, 10, 200, 110, '#fff4d0', 0.3, 1), sparkles(R, 5, 110, 10, 196, 70, '#ffffff', 1.5),
  ]);
}

/** Red Dinosaur: a tyrannosaur roars with jaws wide open, huge head thrust forward, tiny arms and massive striding legs, before an erupting volcano under a red sky. */
export function ndinosaurr() {
  const R = rng(51412);
  const body = smooth([[66, 58], [90, 52], [114, 56], [130, 66], [134, 80], [124, 92], [104, 96], [82, 92], [66, 80]]);
  const tail = taper([[74, 66, 28], [48, 62, 17], [26, 66, 9], [8, 74, 2]]);
  const neck = taper([[122, 68, 24], [134, 58, 19], [142, 50, 16]]);
  const upper = smooth([[132, 52], [138, 40], [152, 34], [170, 34], [184, 38], [188, 44, 0], [176, 48], [158, 52], [142, 58]]);
  const lower = smooth([[138, 60], [154, 60], [172, 64], [180, 72, 0], [170, 72], [152, 72], [138, 68]]);
  const legN = taper([[94, 80, 24], [106, 98, 15], [100, 114, 9], [98, 122, 7]]) + `M90 120h16l8 6h-28Z`;
  const legF = taper([[80, 80, 20], [74, 98, 12], [64, 112, 8], [60, 122, 6]]) + `M54 120h12l6 6h-22Z`;
  const arm = taper([[132, 82, 5], [140, 88, 3.4], [146, 86, 2.2]]) + `M146 86l3 -1l-1 3Z`;
  const teethU = Array.from({ length: 8 }, (_, i) => { const tx = 146 + i * 4.6, ty = 51 + (tx - 146) * -0.15 + 2; return `M${P(tx - 1.3, ty - 1)}L${P(tx, ty + 3)}L${P(tx + 1.3, ty - 1)}Z`; }).join('');
  const teethL = Array.from({ length: 7 }, (_, i) => { const tx = 148 + i * 4.4, ty = 61 + (tx - 148) * 0.15; return `M${P(tx - 1.2, ty + 1)}L${P(tx, ty - 3)}L${P(tx + 1.2, ty + 1)}Z`; }).join('');
  return svg(defs([[0, '#1a0404'], [0.45, '#7a1a0a'], [0.8, '#e0602a'], [1, '#ffb060']], '#ffcf90'), [
    rect('url(#sky)'), path(cloud(60, 14, 40) + cloud(170, 10, 40), '#3a0c08', 'opacity=".8" filter="url(#soft)"'),
    path('M10 112L42 64H58L92 112Z', '#3a120a'), pool('crater', 50, 64, 34, '#ffb040', 0.9), path(flames(R, 6, 40, 60, 68, 12, 26, 3, 7), 'url(#fire)'),
    path('M46 66Q42 86 34 110H40Q46 88 54 68Z', '#ff8a2a', 'opacity=".9"'),
    path('M44 54Q26 26 36 -4H74Q82 14 60 54Z', '#2a0a06', 'opacity=".6" filter="url(#smoke)"'),
    ridge(R, 108, 3, 6, '#2a0c06'), ground(122, '#1e0806'),
    path('M-6 126Q60 120 120 128T206 124V146H-6Z', '#140504'), path('M120 130Q160 124 206 128V132Q170 134 140 132Z', '#ff7020', 'opacity=".75"'),
    pool('hero', 120, 70, 56, '#ff8030', 0.4), pool('roar', 186, 54, 22, '#ffd080', 0.45),
    g('filter="url(#rim)"', [solid(tail + legF + body + legN + neck + upper + lower + arm)]),
    path('M140 56Q160 54 178 46L178 62Q160 62 140 60Z', '#3a0806'),
    path(teethU + teethL, '#f4e8d0'),
    eye(150, 42, 1.4, '#ffd040'),
    stroke('M188 44q6 4 10 2M186 54q8 2 12 6M184 64q6 4 10 8', 0.8, '#ffe0a0', 'opacity=".6"'),
    specks(R, 30, 0, 10, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/** Green Dinosaur: a triceratops with a wide bony frill and three long horns lowers its head to charge through a sunlit fern jungle. */
export function ndinosaurg() {
  const R = rng(51413);
  const body = smooth([[38, 96], [44, 76], [70, 64], [104, 64], [126, 74], [130, 92], [110, 104], [70, 106], [46, 104]]);
  const tail = taper([[44, 90, 16], [26, 98, 8], [10, 106, 2]]);
  const legs = [[60, 96, 56, 126, 18, -4], [50, 98, 44, 126, 14, 4], [116, 94, 122, 126, 14, -3], [104, 96, 100, 126, 12, 3]].map(([x0, y0, x1, y1, w, bend]) => taper([[x0, y0, w * 1.2], [(x0 + x1) / 2 + bend, (y0 + y1) / 2, w * 0.8], [x1, y1 - 3, w * 0.72]]) + `M${r1(x1 - w * 0.5)} ${y1 - 4}h${r1(w)}l2 4h${r1(-w - 4)}Z`).join('');
  const frill = smooth([[122, 88], [118, 66], [124, 48], [136, 40], [150, 44], [158, 58], [152, 76], [140, 88]]) + Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.95 + i * 0.13), cx = 138 + Math.cos(a) * 20, cy = 64 + Math.sin(a) * 22; return `M${P(cx - 2, cy)}L${P(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5)}L${P(cx + 2, cy)}Z`; }).join('');
  const face = smooth([[136, 70], [152, 68], [164, 78], [174, 90, 0], [164, 94], [150, 92], [136, 86]]);
  const hornA = taper([[148, 68, 4.8], [164, 56, 3], [182, 48, 0.8]]);
  const hornB = taper([[144, 70, 4.2], [158, 62, 2.6], [174, 58, 0.6]]);
  const nose = taper([[164, 82, 3.4], [168, 76, 1.8], [170, 72, 0.5]]);
  return svg(defs([[0, '#1a3018'], [0.55, '#5a7a2a'], [1, '#e8c070']], '#f0ffb0'), [
    rect('url(#sky)'), pool('sun', 60, 30, 70, '#fff0c0', 0.6), path('M80 -2h18l30 148h-24Z', '#fff4c0', 'opacity=".16"'), path('M40 -2h10l18 148h-14Z', '#fff4c0', 'opacity=".1"'),
    jungle('#1e3a18', 0.8),
    g('opacity=".6"', [pine(70, 106, 34, '#2a4a1e'), pine(150, 104, 30, '#2a4a1e')]),
    path('M-6 114Q100 106 206 114V146H-6Z', '#2a4018'),
    pool('hero', 104, 84, 56, '#f0ffb0', 0.3),
    g('filter="url(#rim)"', [solid(tail + legs + body + frill + face + hornA + hornB + nose), fern(10, 140, 40, -1.2, 0.02, SIL, 12), fern(196, 140, 36, -1.95, -0.02, SIL, 11), ground(128, SIL)]),
    eye(152, 74, 1.3, '#ffd040'),
    ...Array.from({ length: 10 }, () => circ(between(R, 30, 150), between(R, 124, 130), between(R, 0.8, 2), '#5a4a28')),
    specks(R, 24, 20, 20, 180, 120, '#f0ffb0', 0.3, 0.9, 0.7), sparkles(R, 4, 40, 10, 120, 50, '#ffffff', 1.4),
  ]);
}

/** Multicolor Dinosaur: a feathered raptor leaps mid-stride with its sickle claw raised and jaws open, green jungle ferns on one side and the red glow of a burning ridge on the other. */
export function ndinosaurm() {
  const R = rng(51414);
  const body = smooth([[74, 78], [92, 66], [114, 66], [128, 74], [124, 88], [104, 94], [82, 90]]);
  const tail = taper([[80, 78, 14], [56, 72, 8], [32, 66, 4], [12, 62, 1]]);
  const neck = taper([[120, 74, 13], [132, 62, 10], [138, 52, 8.5]]);
  const upper = smooth([[132, 50], [140, 44], [154, 44], [168, 48], [172, 52, 0], [158, 53], [142, 56]]);
  const lower = smooth([[140, 56], [154, 57], [166, 62, 0], [154, 63], [140, 60]]);
  const legN = taper([[104, 84, 16], [116, 98, 9], [106, 112, 5], [100, 120, 3.6]]) + taper([[100, 120, 3.2], [112, 124, 2.4]]) + 'M102 119q-4 -6 -1 -12l2 1q-2 5 1 10Z';
  const legF = taper([[90, 84, 13], [82, 98, 7.5], [70, 106, 4.5], [60, 108, 3]]) + taper([[60, 108, 2.8], [52, 112, 2]]) + 'M62 106q-2 -6 2 -10l1.6 1q-3 4 -1.6 8Z';
  const arm = taper([[122, 80, 5], [130, 88, 3.6], [138, 86, 2.4]]) + clawFan(138, 86, 1, 0.8, 1);
  const feathers = Array.from({ length: 7 }, (_, i) => { const tx = 96 - i * 3, ty = 66 - i * 0.6; return `M${P(tx, ty + 2)}l-2 -6l4 4Z`; }).join('') + [0, 1, 2].map((i) => `M${P(124 + i * 4, 86 + i * 1.5)}l-1 6l3 -5Z`).join('') + [0, 1, 2, 3].map((i) => `M${P(134 + i * 2, 56 - i * 3)}l-6 -2l5 -1Z`).join('');
  const teeth = Array.from({ length: 6 }, (_, i) => { const tx = 146 + i * 3.6; return `M${P(tx - 1, 53)}L${P(tx, 56)}L${P(tx + 1, 53)}Z`; }).join('');
  return svg(defs([[0, '#1a1410'], [0.55, '#5a4a20'], [1, '#c8a048']], '#fff0b0', [lin('split', [[0, '#2a7a2a', 0.85], [0.45, '#4a6a20', 0.15], [0.55, '#a8401a', 0.15], [1, '#e0501a', 0.85]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    pool('green', 30, 60, 70, '#a8ff70', 0.4), pool('red', 176, 80, 70, '#ff7030', 0.6),
    path('M112 112L140 74L150 80L162 62L176 76L186 70L206 96V112Z', '#3a120a', 'opacity=".85"'),
    path(flames(R, 10, 130, 204, 112, 8, 26, 4, 9), 'url(#fire)', 'opacity=".85"'),
    jungle('#1a4a1c', 0.85),
    path('M-6 112Q100 104 206 112V146H-6Z', '#2a2410'),
    pool('hero', 100, 78, 50, '#ffe0a0', 0.35),
    g('filter="url(#rim)"', [solid(tail + legF + body + legN + neck + upper + lower + arm + feathers), fern(8, 140, 40, -1.2, 0.02, SIL, 12), ground(130, SIL)]),
    path(teeth, '#f4e8d0'), eye(148, 48, 1.1, '#ffd040'),
    specks(R, 18, 0, 20, 90, 120, '#d8ffa0', 0.3, 1), specks(R, 22, 110, 10, 200, 120, '#ffb060', 0.3, 1.1),
  ]);
}

/* ------------------------------------------------------------------ demons */

/** Black Demon: a winged demon crouches on the broken roof of a crypt under a violet moon, bat wings half-folded, horns curling, claws gripping the stone, barbed tail hanging. */
export function ndemonb() {
  const R = rng(51421);
  const b = hero(104, 94, 62, { build: 1.25, stance: 1.0, armL: [1.0, 0.9, 0.5, 1.7], armR: [1.0, 0.9, 0.5, 1.7] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const crouch = [-1, 1].map((s) => taper([[x + s * u * 0.5, b.hipY, u * 1.2], [x + s * u * 1.8, b.hipY - u * 0.6, u * 0.9], [x + s * u * 1.9, b.hipY + u * 1.0, u * 0.6], [x + s * u * 1.4, 92 - u * 0.2, u * 0.45]]) + clawFan(x + s * u * 1.4, 92 - u * 0.3, s, u * 0.3, 1)).join('');
  const handClaws = [-1, 1].map((s) => [-0.25, 0, 0.25].map((k) => taper([[b.hands[s < 0 ? 'L' : 'R'][0] + k * u, b.hands.L[1], u * 0.16], [b.hands[s < 0 ? 'L' : 'R'][0] + k * u * 1.6 + s * u * 0.2, b.hands.L[1] + u * 0.7, u * 0.1], [b.hands[s < 0 ? 'L' : 'R'][0] + k * u * 1.4 + s * u * 0.1, b.hands.L[1] + u * 1.1, u * 0.02]])).join('')).join('') + `M${P(hx - u * 0.5, hy + u * 0.25)}L${P(hx + u * 0.5, hy + u * 0.25)}L${P(hx, hy + u * 1.0)}Z`;
  const w1 = membraneWing(x - u * 0.7, sy + 4, 54, 18, -1), w2 = membraneWing(x + u * 0.7, sy + 4, 54, 18, 1);
  const tail = barbTail([[x, b.hipY + u * 0.2, u * 0.5], [x - u * 2.2, b.hipY + u * 1.4, u * 0.36], [x - u * 3.0, b.hipY + u * 3.6, u * 0.24], [x - u * 2.2, b.hipY + u * 5.0, u * 0.14]]);
  const crypt = 'M50 140V96L58 92H150L158 96V140Z M60 92L104 66L148 92Z';
  const brokenRoof = 'M66 92L104 70L120 80L126 76L142 92Z';
  return svg(defs([[0, '#06040c'], [0.55, '#2a1448'], [1, '#6a4a8a']], '#d0a8ff', [upperClip('dbclip', b)]), [
    rect('url(#sky)'), moon(104, 30, 19, '#e8e0ff', 3),
    path(cloud(40, 30, 22) + cloud(170, 24, 24), '#1e1030', 'opacity=".75" filter="url(#soft)"'),
    g('opacity=".75"', [path('M12 140V80h4v60ZM6 92h16v3H6ZM186 140V84h4v56ZM180 96h16v3h-16Z', '#1a0e28')]),
    ridge(R, 120, 3, 6, '#1a0e24'),
    path(crypt, '#140a1e'), path(brokenRoof, '#1e1030'), path('M96 140V112a8 8 0 0 1 16 0V140Z', '#a070ff', 'opacity=".55"'), pool('door', 104, 124, 22, '#b080ff', 0.6),
    stroke('M50 96H158M62 104h10M136 110h12', 0.8, '#6a4a8a', 'opacity=".7"'),
    pool('hero', 104, 60, 44, '#b080ff', 0.45),
    path(w1.skin + w2.skin, '#1a0e24', 'stroke="#c8a0ff" stroke-width=".7"'), stroke(w1.bones + w2.bones, 1, '#0b0a0c'),
    g('filter="url(#rim)"', [`<g clip-path="url(#dbclip)">${fig(b)}</g>`, solid(crouch + handClaws + hornsOn(b, 1.0) + tail + blobPath(hx, hy, u * 0.62) + `M${P(hx - u * 0.5, hy - u * 0.1)}L${P(hx - u * 1.3, hy - u * 0.5)}L${P(hx - u * 0.55, hy + u * 0.3)}ZM${P(hx + u * 0.5, hy - u * 0.1)}L${P(hx + u * 1.3, hy - u * 0.5)}L${P(hx + u * 0.55, hy + u * 0.3)}Z`)]),
    circ(hx - u * 0.22, hy, u * 0.13, '#ff4060'), circ(hx + u * 0.22, hy, u * 0.13, '#ff4060'), circ(hx, hy, u * 0.6, '#ff4060', 'opacity=".18" filter="url(#glow)"'),
    specks(R, 26, 10, 10, 190, 120, '#c8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** Red Demon: a huge horned demon with goat legs strides out of a wall of hellfire, roaring, clawed hands raised, a whip of flame trailing from one fist. */
export function ndemonr() {
  const R = rng(51422);
  const b = hero(98, 126, 82, { build: 1.5, stance: 1.0, armL: [1.3, -0.3, 2.0, -1.6], armR: [1.4, 0.6, 2.4, 0.2] });
  const u = b.unit, [hx, hy] = b.head, x = hx;
  const jaw = smooth([[hx - u * 0.45, hy + u * 0.3], [hx + u * 0.45, hy + u * 0.3], [hx + u * 0.35, hy + u * 1.0, 0], [hx - u * 0.35, hy + u * 1.0, 0]]);
  const claws = clawFan(b.hands.L[0], b.hands.L[1] - u * 0.1, -1, u * 0.3, -1) + clawFan(b.hands.R[0], b.hands.R[1], 1, u * 0.3, 0.5);
  const spikes = [-1, 1].map((s) => [0, 1].map((i) => taper([[x + s * u * (1.2 + i * 0.5), b.shoulderY + u * 0.0, u * 0.35], [x + s * u * (1.5 + i * 0.6), b.shoulderY - u * (1.0 - i * 0.2), u * 0.04]])).join('')).join('');
  const tail = barbTail([[x - u * 0.2, b.hipY + u * 0.2, u * 0.55], [x - u * 2.6, b.hipY + u * 1.0, u * 0.4], [x - u * 3.4, b.hipY - u * 0.6, u * 0.26], [x - u * 3.0, b.hipY - u * 1.8, u * 0.14]]);
  const [rx, ry] = b.hands.R;
  const whip = `M${P(rx + u * 0.3, ry)}C${P(rx + u * 2, ry + u * 2)} ${P(rx + u * 1, ry + u * 4)} ${P(rx + u * 2.6, ry + u * 4.6)}S${P(rx + u * 3.4, ry + u * 6.4)} ${P(rx + u * 2.0, ry + u * 6.8)}`;
  return svg(defs([[0, '#140202'], [0.45, '#6a0e06'], [0.8, '#d0401a'], [1, '#ffa040']], '#ffc890', [upperClip('drclip', b)]), [
    rect('url(#sky)'), pool('hell', 100, 140, 120, '#ff5a20', 0.75),
    path(cloud(40, 12, 36) + cloud(160, 16, 40), '#3a0806', 'opacity=".75" filter="url(#soft)"'),
    peaks(R, 100, 20, 40, 5, '#3a0a06', 'opacity=".9"'),
    path(flames(R, 16, -4, 204, 116, 18, 48, 6, 14), 'url(#fire)', 'opacity=".8"'),
    ground(122, '#1e0604'), path('M-6 128Q100 120 206 128V146H-6Z', '#120302'),
    g('filter="url(#rim)"', [path(tail, SIL), `<g clip-path="url(#drclip)">${fig(b)}</g>`, solid(goatLegs(b, 1.0) + hornsOn(b, 1.3, 1.25) + jaw + claws + spikes)]),
    stroke(whip, 3.4, '#ff7020', 'opacity=".6" filter="url(#glow)"'), stroke(whip, 1.4, '#ffd070'),
    path(flames(R, 4, rx + u * 1.6, rx + u * 2.8, ry + u * 7, 4, 10, 2, 4), 'url(#fire)'),
    path(`M${P(hx - u * 0.3, hy + u * 0.45)}L${P(hx + u * 0.3, hy + u * 0.45)}L${P(hx, hy + u * 0.85)}Z`, '#ff8030', 'opacity=".9"'),
    circ(hx - u * 0.24, hy - u * 0.05, u * 0.12, '#ffe060'), circ(hx + u * 0.24, hy - u * 0.05, u * 0.12, '#ffe060'),
    path(flames(R, 12, -4, 204, 146, 6, 16, 4, 8), 'url(#fire)', 'opacity=".85"'),
    specks(R, 34, 0, 10, 200, 130, '#ffb070', 0.3, 1.1),
  ]);
}

/** Multicolor Demon: a demon lord stands with great bat wings spread and a three-pronged spear planted, its horned head crowned in flame, the sky behind split between violet shadow and red hellfire over a glowing summoning circle. */
export function ndemonm() {
  const R = rng(51423);
  const b = hero(100, 120, 70, { build: 1.3, stance: 1.0, armL: [1.2, 0.5, 1.6, 1.8], armR: [1.2, 0.4, 2.0, 0.2] });
  const u = b.unit, [hx, hy] = b.head, x = hx, sy = b.shoulderY;
  const w1 = membraneWing(x - u * 0.7, sy + 6, 70, 20, -1), w2 = membraneWing(x + u * 0.7, sy + 6, 70, 20, 1);
  const sp = shaft(b.hands.R, -90, 30, b.ground - b.hands.R[1] + 1), [tx, ty] = sp.top;
  const trident = `M${P(tx - 6, ty + 4)}Q${P(tx - 6, ty - 2)} ${P(tx - 5, ty - 7)}L${P(tx - 4, ty - 2)}Q${P(tx - 4, ty + 2)} ${P(tx, ty + 2)}Q${P(tx + 4, ty + 2)} ${P(tx + 4, ty - 2)}L${P(tx + 5, ty - 7)}Q${P(tx + 6, ty - 2)} ${P(tx + 6, ty + 4)}ZM${P(tx - 1, ty + 2)}L${P(tx, ty - 9)}L${P(tx + 1, ty + 2)}Z`;
  const claws = clawFan(b.hands.L[0], b.hands.L[1], -1, u * 0.28, 1.2);
  const tail = barbTail([[x + u * 0.2, b.hipY + u * 0.3, u * 0.5], [x + u * 2.2, b.hipY + u * 1.8, u * 0.36], [x + u * 4.2, b.hipY + u * 2.0, u * 0.24], [x + u * 5.0, b.hipY + u * 0.8, u * 0.12]]);
  return svg(defs([[0, '#0a0410'], [0.5, '#3a1430'], [1, '#a03a20']], '#ffd0c0', [upperClip('dmclip', b), lin('split', [[0, '#5a2aa0', 0.9], [0.45, '#4a1a6a', 0.2], [0.55, '#a02a10', 0.2], [1, '#ff6020', 0.9]], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)'),
    moon(30, 28, 9, '#e0d0ff', 3), pool('fire', 176, 100, 70, '#ff6a20', 0.7),
    path(cloud(50, 50, 24), '#1e0e30', 'opacity=".7" filter="url(#soft)"'),
    path(flames(R, 8, 140, 204, 116, 12, 36, 4, 10), 'url(#fire)', 'opacity=".85"'),
    g('opacity=".8"', [path('M6 116V70l-4 -8M6 82l8 -10M20 116V86l6 -8', 'none', 'stroke="#1a0e28" stroke-width="2.6"')]),
    ground(116, '#140812'), path('M-6 126Q100 118 206 126V146H-6Z', '#0a040a'),
    `<g transform="translate(100 121) scale(1 .28)"><g filter="url(#glow)" opacity=".8">${glyph(0, 0, 44, '#ff6a40', 10)}</g>${glyph(0, 0, 44, '#e0a0ff', 10)}</g>`,
    pool('hero', 100, 70, 50, '#d080ff', 0.35),
    path(w1.skin, '#1a0e28', 'stroke="#c8a0ff" stroke-width=".8"'), path(w2.skin, '#2a0a08', 'stroke="#ff9a60" stroke-width=".8"'), stroke(w1.bones + w2.bones, 1.1, '#0b0a0c'),
    g('filter="url(#rim)"', [path(tail, SIL), `<g clip-path="url(#dmclip)">${fig(b)}</g>`, solid(goatLegs(b, 0.9) + hornsOn(b, 1.3) + claws), stroke(sp.d, 2), path(trident, SIL)]),
    path(flames(R, 5, hx - u * 0.8, hx + u * 0.8, hy - u * 0.7, 4, 10, 2, 4), 'url(#fire)', 'opacity=".9"'),
    circ(hx - u * 0.22, hy, u * 0.13, '#ffe060'), circ(hx + u * 0.22, hy, u * 0.13, '#ffe060'),
    specks(R, 20, 0, 10, 90, 120, '#d0a8ff', 0.3, 1), specks(R, 20, 110, 10, 200, 120, '#ffb070', 0.3, 1.1),
  ]);
}
