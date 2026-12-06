// Creature kinds, part 17: Snakes, Dwarves, an Eldrazi and Shapeshifters, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, eye, moon, pine, oak, fern, blobPath, solid } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap, glyph, troop } from './spellkit.mjs';
import { hero, shaft } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;

/* ------------------------------------------------------------------ shared parts */

/** A snake head drawn around the neck point (0, 0), pointing +x; open jaws if open. Placed with a transform. */
const SNAKE_HEAD = smooth([[-1, -2.4], [3, -3.1], [6.5, -2.6], [9.2, -1.2], [10, 0.2], [8.4, 1.4], [4.2, 2.0], [-1, 2.4]]);
const SNAKE_OPEN = 'M-1 -2.6C2 -3.4 5 -3.4 7.5 -2.8C9.5 -2.3 11 -1.6 11.6 -0.8L6.5 -0.2Q3 0.3 -1 0.6Z' + 'M-1 0.8Q3 1.2 6 1.6Q9 2.6 10.6 4.4L9.8 4.8Q6 3.8 3 3.3Q0 3 -1 2.8Z';
const snakeHead = (x, y, s, dir, rot = 0, open = false) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${r1(dir * s)} ${r1(s)})"><path d="${open ? SNAKE_OPEN : SNAKE_HEAD}"/></g>`;
/** Where a point in snake-head space lands in the picture. */
const headPt = (x, y, s, dir, rot, px, py) => { const a = (rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a), lx = px * dir * s, ly = py * s; return [x + lx * c - ly * sn, y + lx * sn + ly * c]; };
/** Fangs and a forked tongue for an open snake head (drawn outside the rim group). */
const fangs = (x, y, s, dir, rot, tongue = '#ff3a3a') => {
  const T = (px, py) => P(...headPt(x, y, s, dir, rot, px, py));
  return path(`M${T(10.6, -0.9)}L${T(10.2, 1.0)}L${T(9.8, -0.7)}ZM${T(8.2, -0.5)}L${T(8.0, 0.9)}L${T(7.6, -0.4)}Z`, '#f4ecd8')
    + stroke(`M${T(6, 0.6)}L${T(13, 1.4)}L${T(15, 0.4)}M${T(13, 1.4)}L${T(15, 2.6)}`, 0.5 * s, tongue);
};
/** A scaled band pattern along a snake body: faint chevrons at the given points. */
const scales = (pts, color, op = 0.35) => stroke(pts.map(([x, y, w]) => `M${P(x - w * 0.25, y - w * 0.15)}l${r1(w * 0.25)} ${r1(w * 0.18)}l${r1(w * 0.25)} ${r1(-w * 0.18)}`).join(''), 0.5, color, `opacity="${op}"`);

/**
 * A short, broad dwarf: big bearded head, barrel chest, thick short legs and heavy boots.
 * Arm specs are [elbow dx, dy, hand dx, dy] in head units from the shoulder (armL: +x points left).
 */
const dwarf = (x, gy, u, o = {}) => {
  const d = o.dir ?? 1, st = o.stance ?? 0.35;
  const crown = gy - u * (o.run ? 4.9 : 4.4), hy = crown + u * 0.6, shY = crown + u * 1.35, waist = crown + u * 2.7, hip = crown + u * 2.95, sw = u * 1.5;
  const torso = smooth([[x - u * 0.45, crown + u * 1.05], [x - sw * 0.8, shY - u * 0.12], [x - sw, shY + u * 0.3], [x - sw * 1.04, shY + u * 1.0], [x - u * 1.3, waist], [x - u * 1.2, hip + u * 0.35], [x + u * 1.2, hip + u * 0.35], [x + u * 1.3, waist], [x + sw * 1.04, shY + u * 1.0], [x + sw, shY + u * 0.3], [x + sw * 0.8, shY - u * 0.12], [x + u * 0.45, crown + u * 1.05]]);
  const leg = (s) => taper([[x + s * u * 0.62, hip, u * 0.95], [x + s * u * (0.72 + st), hip + u * 0.75, u * 0.82], [x + s * u * (0.82 + st), gy - u * 0.3, u * 0.66]]);
  const boot = (s) => { const fx = x + s * u * (0.82 + st); return smooth([[fx - u * 0.42, gy - u * 0.55], [fx + u * 0.42, gy - u * 0.55], [fx + s * u * 0.95, gy - u * 0.18], [fx + s * u * 0.95, gy, 0], [fx - s * u * 0.55, gy, 0]]); };
  const run = () => {
    const f = d, kx = x + f * u * 1.45, fx = x + f * u * 1.45, bk = x - f * u * 0.9, bx = x - f * u * 2.0;
    return taper([[x + f * u * 0.45, hip, u * 0.95], [kx, hip + u * 0.6, u * 0.82], [fx, gy - u * 0.4, u * 0.68]])
      + smooth([[fx - f * u * 0.45, gy - u * 0.6], [fx + f * u * 0.4, gy - u * 0.6], [fx + f * u * 0.95, gy - u * 0.2], [fx + f * u * 0.95, gy, 0], [fx - f * u * 0.5, gy, 0]])
      + taper([[x - f * u * 0.45, hip, u * 0.95], [bk, hip + u * 0.95, u * 0.8], [bx, gy - u * 0.45, u * 0.66]])
      + smooth([[bx - f * u * 0.3, gy - u * 0.95], [bx + f * u * 0.4, gy - u * 0.7], [bx + f * u * 1.0, gy - u * 0.1], [bx + f * u * 0.95, gy, 0], [bx + f * u * 0.2, gy, 0], [bx - f * u * 0.35, gy - u * 0.45]]);
  };
  const head = smooth([[x, hy - u * 0.62], [x + u * 0.5, hy - u * 0.5], [x + u * 0.62, hy], [x + u * 0.45, hy + u * 0.5], [x, hy + u * 0.62], [x - u * 0.45, hy + u * 0.5], [x - u * 0.62, hy], [x - u * 0.5, hy - u * 0.5]]);
  const nose = smooth([[x + d * u * 0.3, hy - u * 0.15], [x + d * u * 0.82, hy + u * 0.1], [x + d * u * 0.78, hy + u * 0.36], [x + d * u * 0.35, hy + u * 0.3]]);
  const bl = o.beard ?? 1.9;
  const beard = smooth([[x - d * u * 0.55, hy + u * 0.05], [x + d * u * 0.72, hy + u * 0.25], [x + d * u * 0.8, hy + u * 0.9], [x + d * u * 0.5, hy + u * (0.8 + bl * 0.55)], [x + d * u * 0.15, hy + u * (0.7 + bl), 0], [x - d * u * 0.2, hy + u * (0.8 + bl * 0.7)], [x - d * u * 0.65, hy + u * 0.8]]);
  const arm = (s, spec) => {
    const [ex, ey, hx, hy2] = spec;
    const S0 = [x + s * sw * 0.9, shY + u * 0.32], E = [S0[0] + s * ex * u, S0[1] + ey * u], H = [S0[0] + s * hx * u, S0[1] + hy2 * u];
    const k = o.armW ?? 1;
    return { d: taper([[S0[0], S0[1], u * 0.82 * k], [E[0], E[1], u * 0.62 * k], [H[0], H[1], u * 0.5 * k]]) + blobPath(H[0], H[1], u * (o.fist ?? 0.36 * k)), hand: H };
  };
  const A = arm(-1, o.armL ?? [0.3, 1.2, 0.4, 2.2]), B = arm(1, o.armR ?? [0.3, 1.2, 0.4, 2.2]);
  const belt = `M${P(x - u * 1.32, waist - u * 0.18)}H${r1(x + u * 1.32)}V${r1(waist + u * 0.22)}H${r1(x - u * 1.32)}Z`;
  return { beard, d: [...(o.noLegs ? [] : o.run ? [run()] : [leg(-1), leg(1), boot(-1), boot(1)]), torso, belt, A.d, B.d, head, nose, beard].join(''), hands: { L: A.hand, R: B.hand }, head: [x, hy], u, shY, waist, hip, crown, beltY: waist, sw };
};
/** A round dwarf helm with a nose guard and short horns or wings (kind: 'horn', 'wing', 'crest'). */
const dwarfHelm = (dw, kind = 'horn', d = 1) => {
  const u = dw.u, [hx, hy] = dw.head;
  const cap = `M${P(hx - u * 0.66, hy)}Q${P(hx - u * 0.66, hy - u * 0.85)} ${P(hx, hy - u * 0.88)}Q${P(hx + u * 0.66, hy - u * 0.85)} ${P(hx + u * 0.66, hy)}L${P(hx + u * 0.72, hy + u * 0.08)}H${r1(hx - u * 0.72)}Z`;
  const guard = `M${P(hx + d * u * 0.3, hy - u * 0.1)}l${r1(d * u * 0.24)} ${r1(u * 0.55)}l${r1(-d * u * 0.14)} 0Z`;
  const extra = kind === 'horn' ? [-1, 1].map((s) => taper([[hx + s * u * 0.55, hy - u * 0.45, u * 0.34], [hx + s * u * 1.05, hy - u * 0.8, u * 0.22], [hx + s * u * 1.15, hy - u * 1.35, u * 0.05]])).join('')
    : kind === 'wing' ? [-1, 1].map((s) => smooth([[hx + s * u * 0.5, hy - u * 0.35], [hx + s * u * 1.05, hy - u * 1.0], [hx + s * u * 1.0, hy - u * 0.75], [hx + s * u * 1.2, hy - u * 0.7, 0], [hx + s * u * 0.95, hy - u * 0.45], [hx + s * u * 1.0, hy - u * 0.3, 0], [hx + s * u * 0.6, hy - u * 0.1]])).join('')
    : `M${P(hx - u * 0.1, hy - u * 0.86)}Q${P(hx, hy - u * 1.35)} ${P(hx + u * 0.12, hy - u * 0.86)}Z`;
  return cap + guard + extra;
};
/** Beard strands and outline in rim light so the beard reads against the dark chest. */
const beardLines = (dw, color, d = 1) => { const u = dw.u, [hx, hy] = dw.head; return stroke(dw.beard, 0.7, color, 'opacity=".7"') + stroke([-0.3, 0, 0.3].map((k) => `M${P(hx + d * u * (0.15 + k), hy + u * 0.7)}q${r1(d * u * 0.1)} ${r1(u * 0.6)} ${r1(-d * u * 0.05)} ${r1(u * 1.2)}`).join(''), 0.5, color, 'opacity=".45"'); };
/** An axe: a haft from the hand and a crescent bit at the top end. */
const axe = (hand, deg, up, down, bit = 5, d = 1, double = false) => {
  const sh = shaft(hand, deg, up, down), [tx, ty] = sh.top, c = sh.c, s = sh.s;
  const at = (a, b) => P(tx - c * a + -s * b * d, ty - s * a + c * b * d);
  const blade = (k) => `M${at(0.5, 0)}L${at(-0.5, k * bit * 0.4)}Q${at(-bit * 0.9, k * bit * 1.15)} ${at(-bit * 0.2, k * bit * 1.45)}Q${at(bit * 0.6, k * bit * 1.2)} ${at(bit * 1.3, k * bit * 1.3)}Q${at(bit * 0.9, k * bit * 0.6)} ${at(bit * 0.9, 0)}Z`;
  return { haft: sh.d, head: blade(1) + (double ? blade(-1) : ''), top: sh.top, low: sh.low };
};
/** A war hammer: haft and a square block head. */
const hammer = (hand, deg, up, down, sz = 4) => {
  const sh = shaft(hand, deg, up, down), [tx, ty] = sh.top;
  return { haft: sh.d, head: taper([[tx - sh.s * sz * 1.1, ty + sh.c * sz * 1.1, sz * 1.5], [tx + sh.s * sz * 1.1, ty - sh.c * sz * 1.1, sz * 1.5]]), top: sh.top, low: sh.low };
};
/** A broken tower: a ragged-topped stone stump with a window. */
const ruinTower = (x, base, w, h, fill, op = 1) => path(`M${x} ${base}V${base - h * 0.8}l${r1(w * 0.2)} ${r1(-h * 0.2)}l${r1(w * 0.15)} ${r1(h * 0.12)}l${r1(w * 0.2)} ${r1(-h * 0.06)}l${r1(w * 0.18)} ${r1(h * 0.2)}l${r1(w * 0.27)} ${r1(-h * 0.04)}V${base}Z`, fill, `opacity="${op}"`) + path(`M${r1(x + w * 0.4)} ${r1(base - h * 0.55)}h${r1(w * 0.2)}v${r1(h * 0.18)}h${r1(-w * 0.2)}Z`, '#000', `opacity="${op * 0.35}"`);
/** Downward-hanging tendrils from a row of roots, swaying and tapering. */
const hangers = (R, x0, x1, y, n, len, w) => Array.from({ length: n }, (_, i) => {
  let px = x0 + ((x1 - x0) * (i + 0.5)) / n + between(R, -2, 2), py = y + between(R, -3, 3), a = Math.PI / 2 + between(R, -0.3, 0.3);
  const L = len * between(R, 0.6, 1.1), pts = [[px, py, w]];
  for (let k = 1; k <= 5; k++) { a += between(R, -0.45, 0.45); px += Math.cos(a) * L / 5; py += Math.sin(a) * L / 5; pts.push([px, py, w * (1 - k / 5.4)]); }
  return taper(pts);
}).join('');
/** A wolf's head on a neck point (0, 0), pointing +x: muzzle, pointed ears. */
const WOLF_HEAD = smooth([[-3, 2.5], [-3.4, -1.2], [-2.2, -3.2], [-1.6, -6.4, 0], [-0.2, -3.6], [1.2, -3.8], [2.2, -6.2, 0], [2.8, -3.0], [4.4, -2.0], [8.6, -1.2], [9.2, 0.2, 0], [8.2, 1.2], [4.6, 1.6], [3.4, 3.4], [0, 4.2]]);

/* ------------------------------------------------------------------ snakes */

/** Blue Snake: a great sea serpent rears its fanged head out of a stormy sea, coils looping through the waves, lightning in the clouds and a tiny ship for scale. */
export function nsnakeu() {
  const R = rng(51701);
  const neck = [[150, 132, 18], [148, 110, 16], [138, 84, 14], [120, 60, 12], [104, 44, 10], [96, 38, 9]];
  const coil1 = [[22, 122, 8], [30, 102, 11], [46, 96, 12], [60, 104, 12], [66, 122, 11]];
  const coil2 = [[82, 126, 9], [90, 110, 12], [104, 106, 13], [116, 112, 13], [120, 126, 12]];
  const H = [96, 38], s = 2.0, rot = 200, dir = 1;
  const waves = Array.from({ length: 12 }, (_, i) => { const yy = 112 + (i % 4) * 7, xx = between(R, -10, 190); return `M${P(xx, yy)}q7 -4 14 0q6 3 12 -1`; }).join('');
  return svg(defs([[0, '#040c22'], [0.45, '#163a6a'], [0.8, '#4a8ac0'], [1, '#a8d8f4']], '#bfeaff'), [
    rect('url(#sky)'), pool('storm', 120, 40, 90, '#6ab0ff', 0.35),
    path(cloud(30, 22, 30) + cloud(170, 16, 28) + cloud(100, 8, 24), '#0a1830', 'opacity=".8" filter="url(#soft)"'),
    zap(bolt(176, 10, 186, 70, 51711, 6, 5), 1.1, '#8ac8ff', '#f0f8ff'),
    path('M-6 112Q50 106 100 110T206 108V146H-6Z', '#123a62'), pool('sea', 110, 116, 80, '#5aa8e0', 0.4),
    path('M170 108l6 -1l1 -8l-2 0l-1 6h-3l0 -8l-1 0l-1 9ZM166 108h16l-3 3h-10Z', '#0a1426', 'opacity=".8"'),
    g('filter="url(#rim)"', [solid(taper(coil1) + taper(coil2) + taper(neck)), snakeHead(H[0], H[1], s, dir, rot, true),
      solid(smooth([[134, 82], [128, 70], [140, 62, 0], [138, 76]]) + smooth([[122, 60], [114, 48], [126, 44, 0], [126, 56]]))]),
    fangs(H[0], H[1], s, dir, rot), eye(...headPt(H[0], H[1], s, dir, rot, 4.6, -1.7), 1.2, '#bff4ff'),
    scales(neck, '#bfeaff', 0.4), scales(coil1, '#bfeaff', 0.3), scales(coil2, '#bfeaff', 0.3),
    path('M-6 124Q40 116 70 122Q100 128 130 120Q170 114 206 122V146H-6Z', '#0c2a4c'),
    stroke(waves, 0.9, '#bfeaff', 'opacity=".55"'),
    path('M10 122q6 -6 12 -1M60 121q5 -5 10 0M78 124q5 -6 10 -1M118 123q6 -6 12 0M140 128q6 -6 14 0', 'none', 'stroke="#e8f8ff" stroke-width="1.1" opacity=".75"'),
    specks(R, 30, 0, 10, 200, 110, '#d8f0ff', 0.3, 0.9, 0.6),
  ]);
}

/** Black Snake: a hooded cobra rears up from the black water of a moonlit swamp, hood spread wide and fangs bared, dead trees and violet mist behind it. */
export function nsnakeb() {
  const R = rng(51702);
  const body = [[60, 128, 9], [78, 118, 12], [104, 120, 13], [124, 128, 12], [140, 122, 12], [132, 110, 13], [112, 104, 14], [104, 86, 13], [104, 66, 11], [106, 52, 9]];
  const hood = smooth([[104, 42], [120, 48], [126, 62], [120, 78], [108, 86], [100, 86], [88, 78], [82, 62], [88, 48]]);
  const H = [102, 46], s = 2.6, rot = -14, dir = 1;
  const deadTree = (x, y, h, k) => solid(taper([[x, y, 4], [x + k, y - h * 0.5, 2.6], [x - k * 0.5, y - h, 1]]) + taper([[x + k * 0.6, y - h * 0.45, 1.8], [x + k * 2.6, y - h * 0.7, 1], [x + k * 3.2, y - h * 0.82, 0.3]]) + taper([[x, y - h * 0.7, 1.4], [x - k * 2, y - h * 0.85, 0.6]]), '#1a0e26');
  return svg(defs([[0, '#0a0614'], [0.5, '#2e1a4a'], [0.85, '#6a4a8a'], [1, '#a88ac0']], '#e0c8ff'), [
    rect('url(#sky)'), moon(152, 30, 15, '#f0e8ff', 3), pool('mg', 152, 30, 60, '#c8a8ff', 0.4),
    deadTree(24, 112, 70, 5), deadTree(176, 110, 56, -4), deadTree(50, 108, 40, -3),
    path('M-6 100Q50 94 100 98T206 96V146H-6Z', '#1e1230', 'opacity=".9"'),
    path('M-6 108Q100 98 206 108V146H-6Z', '#140c22'), pool('water', 104, 124, 70, '#8a5ac0', 0.35),
    path(cloud(40, 104, 22) + cloud(160, 102, 24), '#8a6aa8', 'opacity=".35" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [solid(taper(body) + hood), snakeHead(H[0], H[1], s, dir, rot, true)]),
    path(smooth([[104, 54], [112, 58], [112, 70], [104, 76], [96, 70], [96, 58]]), '#3a2458', 'opacity=".8"'),
    circ(98, 62, 2, '#c8a0ff', 'opacity=".7"'), circ(110, 62, 2, '#c8a0ff', 'opacity=".7"'),
    fangs(H[0], H[1], s, dir, rot, '#ff4a6a'), eye(...headPt(H[0], H[1], s, dir, rot, 4.6, -1.7), 1.2, '#e8ff60'),
    scales(body.slice(0, 7), '#d8b8ff', 0.3),
    stroke('M40 132q10 -3 20 0M120 136q12 -3 24 0M150 130q8 -2 16 0', 0.8, '#c8a8ff', 'opacity=".5"'),
    specks(R, 26, 0, 10, 200, 120, '#e0c8ff', 0.3, 1, 0.6),
  ]);
}

/** Green Snake: a snake-folk warrior with a wide flared cobra hood around its snake face, a human torso and arms gripping a spear, rearing on one long coiling serpent tail in a sunlit jungle clearing. */
export function nsnakeg() {
  const R = rng(51703);
  const b = hero(92, 104, 62, { build: 1.05, stance: 0.2, armL: [0.9, 0.7, 1.6, -0.1], armR: [1.0, 0.9, 1.9, 0.3] });
  const u = b.unit, [hx, hy] = b.head, sy = b.shoulderY;
  const clip = `<clipPath id="up"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + u * 0.2 + 10)}"/></clipPath>`;
  const tail = [[92, b.hipY - u * 0.4, u * 1.5], [94, b.hipY + u * 1.3, u * 1.45], [100, 116, u * 1.35], [122, 124, u * 1.2], [148, 122, u * 1.0], [164, 112, u * 0.8], [162, 98, u * 0.6], [150, 96, u * 0.45], [146, 104, u * 0.3], [151, 108, u * 0.15]];
  const hood = smooth([[hx, hy - u * 1.05], [hx + u * 1.3, hy - u * 0.75], [hx + u * 2.3, hy + u * 0.3], [hx + u * 2.2, hy + u * 1.5], [hx + u * 1.1, sy + u * 0.6], [hx - u * 1.1, sy + u * 0.6], [hx - u * 2.2, hy + u * 1.5], [hx - u * 2.3, hy + u * 0.3], [hx - u * 1.3, hy - u * 0.75]]);
  const face = smooth([[hx, hy - u * 0.95], [hx + u * 0.6, hy - u * 0.65], [hx + u * 0.65, hy + u * 0.05], [hx + u * 0.28, hy + u * 0.72], [hx, hy + u * 0.82], [hx - u * 0.28, hy + u * 0.72], [hx - u * 0.65, hy + u * 0.05], [hx - u * 0.6, hy - u * 0.65]]);
  const mark = smooth([[hx - u * 1.1, hy + u * 0.9], [hx - u * 0.6, hy + u * 0.6], [hx, hy + u * 1.05], [hx + u * 0.6, hy + u * 0.6], [hx + u * 1.1, hy + u * 0.9], [hx + u * 0.6, hy + u * 1.25], [hx, hy + u * 1.35], [hx - u * 0.6, hy + u * 1.25]]);
  const sp = shaft(b.hands.R, -96, 32, 26);
  const tip = `M${P(sp.top[0] - 2, sp.top[1] + 2)}L${P(sp.top[0] + sp.c * 7, sp.top[1] + sp.s * 7)}L${P(sp.top[0] + 2, sp.top[1] + 1)}Z`;
  const leafy = (x, y, a, L) => `<path d="M0 0Q${r1(L * 0.5)} ${r1(-L * 0.3)} ${L} 0Q${r1(L * 0.5)} ${r1(L * 0.3)} 0 0Z" transform="translate(${x} ${y}) rotate(${a})"/>`;
  return svg(defs([[0, '#0e2a14'], [0.5, '#3a7a2a'], [0.85, '#a8c860'], [1, '#f0f0b0']], '#f0ffb0', [clip]), [
    rect('url(#sky)'), pool('sun', 100, 40, 90, '#fff0a0', 0.5),
    beam(70, -6, 90, 120, 6, 18, '#fff4c0', 0.18), beam(130, -6, 116, 120, 5, 14, '#fff4c0', 0.14),
    g('fill="#1a4a1a" opacity=".85"', [path('M10 120Q6 80 16 30M190 120Q194 80 184 34', 'none', 'stroke="#1a4a1a" stroke-width="3.4"'), ...[[16, 30, -160, 26], [16, 30, -100, 22], [16, 30, -30, 26], [16, 30, 20, 20], [184, 34, -170, 24], [184, 34, -80, 24], [184, 34, -20, 26], [184, 34, 160, 20]].map(([x, y, a, L]) => leafy(x, y, a, L))]),
    fern(30, 124, 22, -1.3, 0.12, '#1e5a1e'), fern(186, 126, 18, -1.9, -0.12, '#1e5a1e'),
    ground(116, '#2a5a1e'), path('M-6 124Q100 118 206 124V146H-6Z', '#173a12'),
    g('filter="url(#rim)"', [solid(taper(tail)), solid(hood), `<g clip-path="url(#up)">${fig(b)}</g>`, solid(face), stroke(sp.d, 1.4), solid(tip)]),
    path(mark, '#9ac860', 'opacity=".45"'), stroke(`M${P(hx - u * 1.9, hy + u * 0.6)}Q${P(hx - u * 1.4, hy - u * 0.3)} ${P(hx - u * 0.75, hy - u * 0.55)}M${P(hx + u * 1.9, hy + u * 0.6)}Q${P(hx + u * 1.4, hy - u * 0.3)} ${P(hx + u * 0.75, hy - u * 0.55)}M${P(hx - u * 1.6, hy + u * 1.4)}Q${P(hx - u * 1.2, hy + u * 0.6)} ${P(hx - u * 0.8, hy + u * 0.4)}M${P(hx + u * 1.6, hy + u * 1.4)}Q${P(hx + u * 1.2, hy + u * 0.6)} ${P(hx + u * 0.8, hy + u * 0.4)}`, 0.6, '#c8f080', 'opacity=".5"'),
    path(`M${P(hx - u * 0.45, hy - u * 0.15)}l${r1(u * 0.32)} ${r1(u * 0.12)}l${r1(-u * 0.3)} ${r1(u * 0.1)}ZM${P(hx + u * 0.45, hy - u * 0.15)}l${r1(-u * 0.32)} ${r1(u * 0.12)}l${r1(u * 0.3)} ${r1(u * 0.1)}Z`, '#f8ff60'),
    stroke(`M${P(hx, hy + u * 0.8)}v${r1(u * 0.6)}l${r1(-u * 0.2)} ${r1(u * 0.3)}M${P(hx, hy + u * 1.4)}l${r1(u * 0.2)} ${r1(u * 0.3)}`, 0.55, '#ff4040'),
    scales(tail, '#e8ffb0', 0.35),
    specks(R, 24, 20, 20, 180, 110, '#f0ffb0', 0.3, 1, 0.7), sparkles(R, 5, 40, 20, 160, 90, '#fff8c0', 1.6),
  ]);
}

/** Multicolor Snake: a huge serpent slithers in long S-curves through a ruined temple, half in violet swamp shadow and half in green jungle light, its head raised over a glowing idol. */
export function nsnakem() {
  const R = rng(51704);
  const pillar = 'M70 112V40l4 -4l3 3l4 -5l3 4l2 -1V112Z';
  const wrap = [[8, 110, 4], [24, 120, 9], [44, 128, 13], [66, 120, 16], [84, 112, 17], [104, 118, 17], [124, 128, 16], [148, 122, 15], [160, 102, 14], [158, 78, 12], [150, 60, 11], [150, 46, 10]];
  const H = [150, 44], s = 2.7, rot = 160, dir = 1;
  return svg(defs([[0, '#140a24'], [0.5, '#3a2a5a'], [0.8, '#4a7a3a'], [1, '#c8d880']], '#e8ffd0', [lin('split', [[0, '#5a2a8a'], [0.35, '#4a3a6a'], [0.65, '#3a6a3a'], [1, '#4a9a2a']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)', 0.5),
    pool('vio', 30, 40, 80, '#a06ae0', 0.5), pool('grn', 170, 40, 80, '#b0e060', 0.5), moon(28, 26, 9, '#f0e0ff', 2),
    g('opacity=".75"', [oak(R, 176, 112, 60, '#1a4a1a'), oak(R, 150, 116, 40, '#1e5420')]),
    path('M4 112L10 84L12 112ZM22 114L28 76L32 114ZM40 116L44 96L46 116Z', '#1e0e32', 'opacity=".8"'),
    path('M-6 112Q100 104 206 112V146H-6Z', 'url(#split)'), path('M-6 124Q100 118 206 124V146H-6Z', '#0e0a14', 'opacity=".7"'),
    path('M96 112V92h28v20Z', '#2a2236'), pool('idol', 110, 80, 26, '#ffe080', 0.85), path('M104 92v-10q6 -8 12 0v10ZM100 94h20v-3h-20Z', '#ffd060'), circ(110, 77, 3, '#fff2c0'),
    path('M118 128V110h10v18ZM130 128v-8h8v8ZM70 128v-6h12v6Z', '#2a2230', 'opacity=".9"'),
    path(pillar, '#2a2236'), path('M64 40h26v-4h-26Z', '#2a2236'),
    g('filter="url(#rim)"', [solid(taper(wrap)), snakeHead(H[0], H[1], s, dir, rot, false)]),
    eye(...headPt(H[0], H[1], s, dir, rot, 4.6, -1.7), 1.1, '#fff060'),
    stroke(`M${P(...headPt(H[0], H[1], s, dir, rot, 10, 0.2))}L${P(...headPt(H[0], H[1], s, dir, rot, 14, 0.4))}l1 -1.4M${P(...headPt(H[0], H[1], s, dir, rot, 14, 0.4))}l-0.4 1.6`, 0.6, '#ff4040'),
    scales(wrap, '#f0e8ff', 0.3),
    specks(R, 16, 0, 10, 100, 110, '#d8b8ff', 0.3, 1, 0.7), specks(R, 16, 100, 10, 200, 110, '#e8ffb0', 0.3, 1, 0.7),
  ]);
}

/* ------------------------------------------------------------------ dwarves */

/** White Dwarf: a stout armored dwarf guard with a winged helm, a big round shield and a war hammer on his shoulder, standing before the golden-lit gate of a mountain hall. */
export function ndwarfw() {
  const R = rng(51705);
  const dw = dwarf(100, 124, 15, { dir: 1, stance: 0.45, armL: [0.6, 0.9, 0.9, 1.6], armR: [0.7, 1.0, 0.4, -0.2], beard: 2.0 });
  const u = dw.u, [lx, ly] = dw.hands.L;
  const sh = blobPath(lx - 6, ly - 4, u * 1.45), boss = blobPath(lx - 6, ly - 4, u * 0.4);
  const hm = hammer(dw.hands.R, -120, 26, 6, 4.4);
  const gate = 'M56 112V54Q100 6 144 54V112Z', door = 'M72 112V64Q100 30 128 64V112Z';
  return svg(defs([[0, '#3a3a5a'], [0.45, '#a8885a'], [0.8, '#f0d8a0'], [1, '#fff6e0']], '#fff4d0'), [
    rect('url(#sky)'), peaks(R, 70, 30, 70, 6, '#8a7a6a', 'opacity=".55"'),
    path('M-6 112L30 40L60 70L100 20L140 70L170 36L206 112Z', '#6a5a4a'),
    path(gate, '#a88a5a'), path(door, '#fff0c0'), pool('door', 100, 90, 60, '#fff2c0', 0.9), rays(100, 76, 18, 80, 22, '#fff6d8', 1, 0.3),
    path('M60 58h80M64 50h72', 'none', 'stroke="#7a5a3a" stroke-width="1.2"'), path('M50 112V60h6v52ZM144 112V60h6v52Z', '#7a6040'),
    path('M30 112v-26l6 -8l6 8v26ZM158 112v-26l6 -8l6 8v26Z', '#6a5038'), path('M36 70v-14h1v14ZM164 70v-14h1v14Z', '#6a5038'), path('M37 56h8l-8 4ZM165 56h8l-8 4Z', '#e8c870'),
    ground(116, '#8a6a48'), path('M60 116h80l12 12H48Z', '#b89a6a'), path('M-6 128H206V146H-6Z', '#4a3624'),
    g('filter="url(#rim)"', [solid(dw.d + dwarfHelm(dw, 'wing', 1)), stroke(hm.haft, 1.8), solid(hm.head), path(sh, SIL)]),
    path(boss, '#e8c870'), stroke(`M${P(lx - 6 - u * 1.1, ly - 4)}h${r1(u * 2.2)}M${P(lx - 6, ly - 4 - u * 1.1)}v${r1(u * 2.2)}`, 0.6, '#e8c870', 'opacity=".6"'),
    beardLines(dw, '#fff4d0'), eye(dw.head[0] + u * 0.35, dw.head[1] - u * 0.05, u * 0.1, '#fff4c0'),
    sparkles(R, 8, 40, 20, 160, 100, '#ffffff', 1.8), specks(R, 30, 20, 20, 180, 120, '#fff6d8', 0.3, 1, 0.7),
  ]);
}

/** Red Dwarf: a horn-helmed dwarf berserker charges at a run across a stone bridge, a huge double-bladed axe swung up over his head in both hands, a lava river glowing far below. */
export function ndwarfr() {
  const R = rng(51706);
  const x = 98, gy = 112;
  const dw = dwarf(x, gy, 14, { dir: 1, run: true, noLegs: true, armW: 1.05, fist: 0.27, armL: [0.75, -0.85, 0.35, -2.3], armR: [0.7, -0.9, 0.3, -2.4], beard: 1.7 });
  const u = dw.u, hip = dw.hip, [L, Rh] = [dw.hands.L, dw.hands.R], [hx, hy] = dw.head;
  const deg = (Math.atan2(L[1] - Rh[1], L[0] - Rh[0]) * 180) / Math.PI;
  const ax = axe(Rh, deg, Math.hypot(L[0] - Rh[0], L[1] - Rh[1]) + 16, 7, 8.5, 1, true);
  const grips = [L, Rh].map(([gx, gyy]) => `M${P(gx - u * 0.3, gyy - u * 0.05)}h${r1(u * 0.6)}`).join('');
  const horns = [-1, 1].map((s) => taper([[hx + s * u * 0.55, hy - u * 0.3, u * 0.36], [hx + s * u * 1.05, hy - u * 0.35, u * 0.28], [hx + s * u * 1.35, hy - u * 0.6, u * 0.18], [hx + s * u * 1.4, hy - u * 0.95, u * 0.04]])).join('');
  const bx = x - u * 2.0, ax0 = x + u * 1.45, ay = hip + u * 1.2;
  const legs = taper([[x - u * 0.35, hip, u * 0.95], [x - u * 1.17, hip + u * 0.85, u * 0.8], [bx, gy - u * 0.4, u * 0.66]])
    + smooth([[bx - u * 0.35, gy - u * 0.85], [bx + u * 0.3, gy - u * 0.65], [bx + u * 0.95, gy - u * 0.12], [bx + u * 0.9, gy, 0], [bx + u * 0.1, gy, 0], [bx - u * 0.4, gy - u * 0.4]])
    + taper([[x + u * 0.45, hip, u * 0.95], [x + u * 1.65, hip + u * 0.02, u * 0.85], [ax0, ay, u * 0.68]])
    + smooth([[ax0 - u * 0.45, ay - u * 0.3], [ax0 + u * 0.4, ay - u * 0.3], [ax0 + u * 0.95, ay + u * 0.12], [ax0 + u * 0.9, ay + u * 0.35, 0], [ax0 - u * 0.5, ay + u * 0.35, 0]]);
  const lean = `transform="rotate(12 ${x} ${r1(hip)})"`;
  return svg(defs([[0, '#1a0604'], [0.5, '#6a1a0a'], [0.85, '#d0501a'], [1, '#ffb050']], '#ffe0a0'), [
    rect('url(#sky)'), pool('lava', 100, 150, 130, '#ff6a10', 0.75),
    peaks(R, 100, 30, 80, 7, '#3a100a', 'opacity=".85"'), path('M160 40l8 -20l8 20Z', '#2a0a06'), path(flames(R, 4, 162, 174, 22, 4, 10, 2, 3), 'url(#fire)'),
    path('M-6 140Q30 128 60 136T120 132T206 136V146H-6Z', '#ffb040'), path('M-6 142Q60 134 120 138T206 140V146H-6Z', '#ffe080'),
    path(flames(R, 8, 10, 190, 136, 4, 12, 3, 6), 'url(#fire)', 'opacity=".8"'),
    path('M-6 112H206V118H-6Z', '#2a0e08'), path('M10 118Q20 132 30 118M60 118Q70 132 80 118M120 118Q130 132 140 118M170 118Q180 132 190 118', 'none', 'stroke="#2a0e08" stroke-width="4"'),
    path(cloud(66, 108, 10) + cloud(54, 110, 8), '#8a4a2a', 'opacity=".55" filter="url(#soft)"'),
    stroke('M20 80h22M14 92h26M24 102h20', 1, '#ffb060', 'opacity=".45"'),
    g('filter="url(#rim)"', [path('M-6 112H206V117H-6Z', SIL), solid(legs), `<g ${lean}>${solid(dw.d + dwarfHelm(dw, 'cap', 1) + horns)}${stroke(ax.haft, 2)}${solid(ax.head)}${stroke(grips, u * 0.22)}</g>`]),
    `<g ${lean}>${beardLines(dw, '#ffd8a0')}${eye(dw.head[0] + u * 0.35, dw.head[1] - u * 0.1, u * 0.12, '#ffd070')}</g>`,
    path(Array.from({ length: 14 }, () => { const x = between(R, 10, 190), y = between(R, 20, 110); return `M${P(x, y)}l1 -2l1 2l-1 1Z`; }).join(''), '#ffb060'),
    specks(R, 30, 0, 20, 200, 110, '#ffb060', 0.3, 1.1, 0.8),
  ]);
}

/** Multicolor Dwarf: a broad, big-bearded dwarf rune-smith stands upright at his anvil with his hammer raised high over a white-hot sword blade, the forge fire roaring orange on one side and carved runes shining cold blue on the cave wall on the other. */
export function ndwarfm() {
  const R = rng(51707);
  const dw = dwarf(82, 124, 16, { dir: 1, stance: 0.3, armL: [0.5, 1.0, 0.2, 1.9], armR: [0.6, -0.9, 0.5, -2.2], beard: 2.3 });
  const u = dw.u;
  const hm = hammer(dw.hands.R, -62, 13, 4, 4);
  const anvil = 'M114 104h40q-2 5 -10 6l-2 4h-14l-2 -4q-10 0 -14 -4Q110 104 114 104ZM128 114h12v6h-12ZM120 120h28v4h-28Z';
  const blade = 'M120 100.2H148L155 102L148 103.8H120Z', tang = 'M110 101.4h10v1.4h-10ZM119 98.6h2v6h-2Z';
  const runes = [[28, 40], [46, 30], [30, 64], [50, 56], [40, 82]].map(([x, y], i) => [`M${x - 4} ${y - 5}l4 10l4 -10M${x - 3} ${y}h6`, `M${x} ${y - 6}v12M${x} ${y - 6}l4 3l-4 3`, `M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8M${x} ${y - 6}v12`, `M${x - 3} ${y + 5}V${y - 5}l6 5l-6 5`, `M${x - 4} ${y}h8M${x} ${y - 5}l-3 10M${x} ${y - 5}l3 10`][i]).join('');
  return svg(defs([[0, '#0a0a1a'], [0.5, '#1e1a2a'], [1, '#3a1a14']], '#ffe8c8', [lin('split', [[0, '#1a3a6a'], [0.5, '#2a1a1a'], [1, '#8a2a0a']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)', 0.8),
    pool('blue', 30, 56, 70, '#4aa0ff', 0.55), stroke(runes, 4, '#4aa0ff', 'opacity=".5" filter="url(#glow)"'), stroke(runes, 1.3, '#d8f0ff'),
    pool('forgeglow', 180, 84, 50, '#ff6a20', 0.6), path('M164 104V72Q180 58 196 72V104Z', '#ffb040'), pool('fm', 180, 92, 24, '#ffe080', 0.95), path(flames(R, 6, 166, 194, 104, 10, 22, 4, 6), 'url(#fire)'),
    path('M158 104V66Q180 48 202 66V104h-6V70Q180 56 164 70V104Z', '#2a1410'),
    ground(124, '#1e1412'), path('M-6 124H206V146H-6Z', '#140c0a'), pool('glowbar', 136, 101, 34, '#ff8a20', 0.9),
    g('filter="url(#rim)"', [path(anvil, SIL), solid(dw.d + dwarfHelm(dw, 'crest', 1)), stroke(hm.haft, 2), solid(hm.head), path(tang, SIL)]),
    stroke('M120 102H152', 5, '#ff9a30', 'opacity=".7" filter="url(#glow)"'), path(blade, '#ffb040', 'filter="url(#glow)"'), path(blade, '#ffe080'), stroke('M121 102H150', 0.8, '#fffbe0'),
    stroke('M126 100l2 -3M136 100l2 -3M144 100l1 -3', 0.7, '#8ad0ff'),
    path(Array.from({ length: 16 }, () => { const a = between(R, -2.9, -0.3), L = between(R, 5, 18), x0 = 136 + Math.cos(a) * 3, y0 = 99 + Math.sin(a) * 3; return `M${P(x0, y0)}L${P(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L)}`; }).join(''), 'none', 'stroke="#ffd070" stroke-width=".7" stroke-linecap="round"'),
    beardLines(dw, '#ffe0b0'), eye(dw.head[0] + u * 0.35, dw.head[1] - u * 0.05, u * 0.1, '#ffe8c0'),
    specks(R, 16, 0, 10, 90, 120, '#bfe4ff', 0.3, 1, 0.7), specks(R, 16, 110, 10, 200, 120, '#ffc080', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ eldrazi */

/** Colorless Eldrazi: a colossal alien horror with a tall pale bony plated head and masses of dangling tendrils towers over a ruined city, its spindly limbs planted among broken towers and a tiny army fleeing below. */
export function neldrazic() {
  const R = rng(51708);
  const body = smooth([[100, 40], [124, 44], [146, 52], [150, 60], [138, 66], [124, 72], [116, 94], [100, 100], [84, 94], [76, 72], [62, 66], [50, 60], [54, 52], [76, 44]]);
  const fingers = (x, y, a0, n, L) => Array.from({ length: n }, (_, i) => { const a = a0 + (i - (n - 1) / 2) * 0.35; return taper([[x, y, 2.2], [x + Math.cos(a) * L * 0.6, y + Math.sin(a) * L * 0.6, 1.4], [x + Math.cos(a + 0.3) * L, y + Math.sin(a + 0.3) * L, 0.3]]); }).join('');
  const limbs = taper([[56, 58, 10], [34, 76, 7], [30, 100, 5], [32, 112, 4]]) + fingers(32, 112, Math.PI / 2 - 0.2, 4, 12)
    + taper([[144, 58, 10], [166, 50, 7], [180, 32, 5], [184, 24, 4]]) + fingers(184, 24, -Math.PI / 2 - 0.1, 4, 12);
  const head = smooth([[100, 4], [110, 10], [114, 26], [112, 42], [106, 54], [100, 58], [94, 54], [88, 42], [86, 26], [90, 10]]);
  const plates = [[100, 6, 12, 8], [100, 15, 14, 7], [100, 24, 15, 7], [100, 33, 14, 7], [100, 42, 11, 7]];
  const plateD = plates.map(([x, y, w, h]) => `M${P(x - w / 2, y + h * 0.3)}Q${P(x, y - h * 0.5)} ${P(x + w / 2, y + h * 0.3)}L${P(x + w * 0.36, y + h)}Q${P(x, y + h * 0.6)} ${P(x - w * 0.36, y + h)}Z`).join('');
  const shoulder = [-1, 1].map((s) => `M${P(100 + s * 18, 46)}Q${P(100 + s * 36, 38)} ${P(100 + s * 50, 52)}L${P(100 + s * 44, 58)}Q${P(100 + s * 32, 50)} ${P(100 + s * 20, 54)}Z`).join('');
  const ribs = [0, 1, 2, 3].map((k) => `M${P(88 + k * 1.5, 62 + k * 7)}Q${P(100, 58 + k * 7)} ${P(112 - k * 1.5, 62 + k * 7)}`).join('');
  const tents = hangers(R, 74, 126, 84, 22, 50, 4.6) + hangers(R, 90, 110, 52, 8, 30, 3) + hangers(R, 66, 134, 64, 8, 26, 3.4);
  return svg(defs([[0, '#2a2a34'], [0.5, '#6a6a78'], [0.85, '#b8b4b0'], [1, '#e8e4dc']], '#f0ece0'), [
    rect('url(#sky)'), pool('pale', 100, 40, 100, '#f4f0e8', 0.4), rays(100, 30, 30, 140, 30, '#e8e4dc', 0.9, 0.18),
    path(cloud(30, 26, 28) + cloud(176, 30, 30), '#3a3a44', 'opacity=".6" filter="url(#smoke)"'),
    ruinTower(4, 122, 16, 40, '#5a5a64', 0.8), ruinTower(160, 122, 14, 30, '#5a5a64', 0.8), ruinTower(128, 124, 10, 22, '#4a4a54', 0.9), ruinTower(52, 124, 12, 26, '#4a4a54', 0.9), ruinTower(146, 124, 8, 34, '#4a4a54', 0.9),
    ground(122, '#3a3a40'), path('M-6 128Q100 122 206 128V146H-6Z', '#24242a'),
    g('filter="url(#rim)"', [solid(limbs + tents + body + shoulder + head)]),
    path(plateD, '#e0dace'), stroke(plateD, 0.5, '#7a746a'), path(shoulder, '#cfc8ba', 'opacity=".85"'), stroke(ribs, 1.6, '#bdb6a8', 'opacity=".8"'),
    stroke('M96 30l4 3l4 -3M95 40l5 3l5 -3', 0.8, '#3a3630'),
    circ(100, 20, 1.4, '#ffffff', 'opacity=".8"'),
    ruinTower(84, 128, 10, 18, '#1a1a20'), ruinTower(104, 128, 8, 14, '#1a1a20'),
    troop(R, 20, 70, 132, 5, '#0e0e12'), troop(R, 132, 180, 133, 5, '#0e0e12'),
    specks(R, 30, 10, 10, 190, 120, '#f0ece0', 0.3, 1, 0.6),
  ]);
}

/* ------------------------------------------------------------------ shapeshifters */

/** Blue Shapeshifter: a cloaked figure on a jagged sea cliff changing into a sea creature, one arm still a human hand raised high and the other a long curling sucker-lined tentacle, its legs melting into tentacles, the storm sea crashing below. */
export function nshapeshifteru() {
  const R = rng(51709);
  const b = hero(72, 112, 80, { build: 1.1, stance: 0.4, armL: [0.9, 0.2, 1.4, -1.0], armR: [0.4, 1.2, 0.5, 2.4] });
  const u = b.unit, [hx, hy] = b.head, sy = b.shoulderY, x = hx;
  const clip = `<clipPath id="up"><rect x="-10" y="-10" width="220" height="${r1(b.waistY + u * 0.4 + 10)}"/></clipPath>`;
  const S = [x + u * 1.15, sy + u * 0.3];
  const tp = [[0, 0, 0.85], [1.4, -0.1, 0.75], [2.8, -0.6, 0.66], [4.0, -1.6, 0.56], [4.6, -2.8, 0.46], [4.3, -3.8, 0.36], [3.5, -4.2, 0.27], [2.8, -3.8, 0.2], [2.7, -3.1, 0.13], [3.2, -2.8, 0.07], [3.5, -3.1, 0.03]].map(([a, c, w]) => [S[0] + a * u, S[1] + c * u, w * u]);
  const tentArm = taper(tp);
  const cen = [S[0] + 3.3 * u, S[1] - 2.9 * u];
  const suckers = tp.slice(1, 9).map(([px, py, w]) => { const dx = cen[0] - px, dy = cen[1] - py, n = Math.hypot(dx, dy) || 1; return circ(px + (dx / n) * w * 0.32, py + (dy / n) * w * 0.32, Math.max(0.5, w * 0.17), '#c8f4ff', 'opacity=".9"'); }).join('');
  const legT = [[-1.6, 1.2], [-0.6, 1.6], [0.4, 1.6], [1.4, 1.0], [2.4, 0.6]].map(([k, c], i) => { const x0 = x + k * u * 0.4, y0 = b.waistY + u * 0.2; return taper([[x0, y0, u * 0.7], [x0 + k * u * 0.5, y0 + u * 1.6, u * 0.55], [x0 + k * u * 1.0, b.ground - u * 0.2, u * 0.38], [x0 + k * u * (1.6 + c * 0.3), b.ground - u * (0.8 + (i % 2) * 0.4), u * 0.18], [x0 + k * u * (1.3 + c * 0.2), b.ground - u * 1.3, u * 0.05]]); }).join('');
  const [lx, ly] = b.hands.L;
  const fingers = [-0.5, -0.15, 0.2, 0.5].map((k, i) => taper([[lx + k * u * 0.4, ly, u * 0.16], [lx + k * u * 0.7, ly - u * (0.55 + (i % 2) * 0.12), u * 0.08]])).join('') + taper([[lx + u * 0.2, ly + u * 0.1, u * 0.15], [lx + u * 0.55, ly - u * 0.05, u * 0.08]]);
  const cloak = smooth([[x - u * 0.5, sy - u * 0.5], [x + u * 0.5, sy - u * 0.35], [x + u * 0.9, sy + u * 0.3], [x + u * 0.5, b.waistY + u * 0.4], [x - u * 0.2, b.waistY + u * 2.3, 0], [x - u * 1.0, b.waistY + u * 1.7], [x - u * 1.7, b.waistY + u * 2.5, 0], [x - u * 2.3, b.waistY + u * 1.5], [x - u * 3.2, b.waistY + u * 1.9, 0], [x - u * 3.0, b.waistY + u * 0.7], [x - u * 3.8, b.waistY + u * 0.6, 0], [x - u * 2.6, sy + u * 1.2], [x - u * 1.3, sy + u * 0.1]]);
  const hoodBack = smooth([[x - u * 0.4, sy - u * 0.6], [x - u * 1.3, sy - u * 0.5], [x - u * 1.5, sy + u * 0.4], [x - u * 0.6, sy + u * 0.3]]);
  const cliff = 'M-6 112L18 110L40 112.5L70 111L104 113L120 112L124 118L120 123L128 128L124 134L134 140L130 146H-6Z';
  const surf = 'M124 136q8 -10 18 -4q6 -8 14 -2q8 -6 16 0M128 144q10 -6 20 -2q10 -6 22 0';
  return svg(defs([[0, '#04102a'], [0.5, '#1a4a7a'], [0.8, '#5aa0d0'], [1, '#c8ecff']], '#bfeaff', [clip]), [
    rect('url(#sky)'), pool('glow', 140, 70, 80, '#6ac8ff', 0.5),
    path(cloud(40, 18, 30) + cloud(170, 14, 26), '#0a1a34', 'opacity=".75" filter="url(#soft)"'), zap(bolt(180, 4, 172, 50, 51719, 5, 4), 1, '#8ac8ff', '#f0f8ff'),
    path('M-6 100Q60 94 120 98T206 96V146H-6Z', '#1a4a7a'), stroke('M140 104q8 -3 16 0M160 112q10 -4 20 0M150 122q6 -2 12 0M176 128q8 -3 16 0', 0.9, '#d8f4ff', 'opacity=".6"'),
    path('M120 130Q160 124 206 130V146H120Z', '#2a6aa0'),
    g('filter="url(#rim)"', [path(cliff, SIL), path(cloak + hoodBack, SIL), `<g clip-path="url(#up)">${fig(b)}</g>`, solid(legT + tentArm + fingers)]),
    stroke(surf, 2.4, '#bfeaff', 'opacity=".45" filter="url(#glow)"'), stroke(surf, 0.9, '#f0fbff'),
    suckers, eye(hx + u * 0.3, hy - u * 0.05, u * 0.12, '#bff4ff'),
    path(smooth([[x + u * 0.5, sy + u * 0.4], [x + u * 1.1, sy + u * 0.2], [x + u * 1.0, sy + u * 1.2], [x + u * 0.5, sy + u * 1.3]]), '#4aa0e0', 'opacity=".5" filter="url(#soft)"'),
    path(Array.from({ length: 7 }, (_, i) => { const p = tp[1 + i]; return `M${P(p[0] - 0.6, p[1] + p[2] * 0.6)}q0.6 1.6 1.2 0Z`; }).join(''), '#bfeaff', 'opacity=".7"'),
    specks(R, 20, 60, 20, 200, 110, '#bfeaff', 0.3, 1.1, 0.8), sparkles(R, 6, 100, 30, 190, 110, '#e8faff', 1.6),
  ]);
}

/** Green Shapeshifter: a man caught mid-change into a wolf in a moonlit forest: his left side still human with a raised open hand, torn shirt sleeve and a leg in ragged trousers, his right side bursting into fur with a hooked claw, a bent wolf leg and a half-formed snarling muzzle with one pointed ear. */
export function nshapeshifterg() {
  const R = rng(51710);
  const b = hero(98, 122, 76, { build: 1.2, stance: 0.8, armL: [0.9, 0.6, 1.3, -0.5], armR: [1.3, 0.5, 2.2, 1.4] });
  const u = b.unit, [hx, hy] = b.head, sy = b.shoulderY, gy = b.ground;
  const clips = `<clipPath id="up"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + u * 0.3 + 10)}"/></clipPath><clipPath id="lh"><rect x="-10" y="-10" width="${r1(hx + 10)}" height="200"/></clipPath>`;
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const fingers = [-0.45, -0.15, 0.15, 0.42].map((k, i) => taper([[lx + k * u * 0.4, ly, u * 0.15], [lx + k * u * 0.65, ly - u * (0.5 + (i % 2) * 0.12), u * 0.08]])).join('') + taper([[lx - u * 0.2, ly + u * 0.1, u * 0.15], [lx - u * 0.55, ly - u * 0.05, u * 0.08]]);
  const claws = [-1, 0, 1].map((k) => taper([[rx, ry + k * u * 0.25, u * 0.26], [rx + u * 0.55, ry + k * u * 0.35 + u * 0.1, u * 0.16], [rx + u * 0.8, ry + k * u * 0.45 + u * 0.55, u * 0.04]])).join('');
  const wolfLeg = taper([[hx + u * 0.45, b.hipY, u * 1.15], [hx + u * 1.35, b.hipY + u * 1.25, u * 0.9], [hx + u * 0.85, b.hipY + u * 2.4, u * 0.55], [hx + u * 1.35, gy - u * 0.3, u * 0.45]])
    + smooth([[hx + u * 1.0, gy - u * 0.5], [hx + u * 1.9, gy - u * 0.45], [hx + u * 2.2, gy, 0], [hx + u * 0.95, gy, 0]])
    + [0, 1, 2].map((k) => taper([[hx + u * (1.8 + k * 0.15), gy - u * 0.15, u * 0.14], [hx + u * (2.15 + k * 0.15), gy + u * 0.05, u * 0.04]])).join('');
  const spikes = (pts, len) => pts.map(([px, py, nx, ny], i) => { const L = len * (0.7 + (i % 3) * 0.2), tx = -ny, ty = nx; return `M${P(px - tx * u * 0.22, py - ty * u * 0.22)}L${P(px + nx * L + tx * u * 0.18, py + ny * L + ty * u * 0.18)}L${P(px + tx * u * 0.22, py + ty * u * 0.22)}Z`; }).join('');
  const along = (a, c, n, nx, ny) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, nx, ny]; });
  const fur = spikes([...along([hx + u * 0.6, sy - u * 0.4], [hx + u * 1.5, sy + u * 0.3], 4, 0.5, -0.86), ...along([hx + u * 1.5, sy + u * 0.6], [b.elbows.R[0], b.elbows.R[1]], 4, 0.6, -0.8), ...along([b.elbows.R[0], b.elbows.R[1]], [rx, ry], 3, 0.9, -0.3), ...along([hx + u * 1.1, sy + u * 1.4], [hx + u * 0.9, b.waistY], 3, 1, 0), ...along([hx + u * 1.5, b.hipY + u * 0.6], [hx + u * 1.3, b.hipY + u * 1.6], 3, 1, -0.1)], u * 0.55);
  const muzzle = taper([[hx + u * 0.15, hy - u * 0.02, u * 0.7], [hx + u * 0.65, hy + u * 0.1, u * 0.5], [hx + u * 0.98, hy + u * 0.2, u * 0.34]]) + smooth([[hx + u * 0.5, hy + u * 0.35], [hx + u * 0.85, hy + u * 0.42], [hx + u * 0.5, hy + u * 0.62]]) + blobPath(hx - u * 0.48, hy + u * 0.05, u * 0.18);
  const ear = `M${P(hx + u * 0.05, hy - u * 0.75)}L${P(hx + u * 0.45, hy - u * 1.6)}L${P(hx + u * 0.6, hy - u * 0.55)}Z`;
  const hair = smooth([[hx - u * 0.45, hy - u * 0.3], [hx - u * 0.55, hy - u * 0.85], [hx - u * 0.1, hy - u * 1.08], [hx + u * 0.15, hy - u * 0.85], [hx - u * 0.1, hy - u * 0.8], [hx - u * 0.3, hy - u * 0.6], [hx - u * 0.75, hy - u * 0.55, 0], [hx - u * 0.6, hy - u * 0.35]]);
  const shirt = `M${P(hx - u * 0.35, sy - u * 0.15)}L${P(hx - u * 1.3, sy + u * 0.15)}L${P(b.elbows.L[0] - u * 0.2, b.elbows.L[1] + u * 0.1)}l${r1(u * 0.2)} ${r1(-u * 0.35)}l${r1(u * 0.2)} ${r1(u * 0.25)}l${r1(u * 0.25)} ${r1(-u * 0.3)}L${P(hx - u * 0.95, sy + u * 1.2)}L${P(hx - u * 0.85, b.waistY + u * 0.4)}l${r1(u * 0.3)} ${r1(-u * 0.3)}l${r1(u * 0.25)} ${r1(u * 0.35)}l${r1(u * 0.3)} ${r1(-u * 0.25)}l${r1(u * 0.25)} ${r1(u * 0.2)}L${P(hx + u * 0.4, b.waistY - u * 0.4)}L${P(hx + u * 0.15, sy + u * 1.4)}L${P(hx + u * 0.5, sy + u * 0.9)}L${P(hx + u * 0.2, sy + u * 0.4)}L${P(hx + u * 0.35, sy - u * 0.15)}Z`;
  const lk = [b.elbows.L[0], 0];
  const hem = `M${P(hx - u * 1.5, gy - u * 1.6)}l${r1(u * 0.3)} ${r1(u * 0.3)}l${r1(u * 0.25)} ${r1(-u * 0.25)}l${r1(u * 0.3)} ${r1(u * 0.35)}l${r1(u * 0.25)} ${r1(-u * 0.3)}`;
  return svg(defs([[0, '#06140c'], [0.5, '#1e4a26'], [0.85, '#7aa040'], [1, '#e0d890']], '#f0ffc0', [clips]), [
    rect('url(#sky)'), moon(152, 26, 13, '#fff8d0', 3), pool('mg', 152, 26, 60, '#f0f0a0', 0.4),
    ...[[14, 120, 70], [36, 124, 54], [178, 120, 74], [194, 124, 50], [58, 116, 36], [164, 116, 34]].map(([x, y, h]) => pine(x, y, h, '#0e2a14')),
    ground(118, '#1e3a18'), pool('clear', 100, 124, 60, '#c8e070', 0.35), path('M-6 126Q100 120 206 126V146H-6Z', '#102410'),
    g('filter="url(#rim)"', [`<g clip-path="url(#up)">${fig(b)}</g>`, `<g clip-path="url(#lh)">${fig(b)}</g>`, solid(wolfLeg + fur + claws + muzzle + ear + hair + fingers)]),
    path(shirt, '#4a5a48', 'opacity=".75"'), stroke(hem, 0.8, '#e8f0c0', 'opacity=".8"'),
    eye(hx + u * 0.3, hy - u * 0.2, u * 0.15, '#ffe040'),
    path(`M${P(hx + u * 0.9, hy + u * 0.36)}l${r1(u * 0.1)} ${r1(u * 0.28)}l${r1(u * 0.1)} ${r1(-u * 0.28)}ZM${P(hx + u * 0.6, hy + u * 0.34)}l${r1(u * 0.1)} ${r1(u * 0.24)}l${r1(u * 0.1)} ${r1(-u * 0.24)}Z`, '#f4ecd8'),
    specks(R, 26, 10, 10, 190, 120, '#f0ffc0', 0.3, 1, 0.7),
  ]);
}

/** Colorless Shapeshifter: a featureless grey mimic in a ruined steel hall, half of it a formless ooze puddled on the floor and the other half already shaped into an armored knight raising a sword. */
export function nshapeshifterc() {
  const R = rng(51711);
  const b = hero(110, 118, 74, { build: 1.15, stance: 0.6, armL: [0.8, 0.9, 1.4, 1.6], armR: [0.6, -0.6, 0.6, -2.0] });
  const u = b.unit, [hx, hy] = b.head;
  const helm = `M${P(hx - u * 0.6, hy + u * 0.55)}V${r1(hy - u * 0.3)}Q${P(hx, hy - u * 1.15)} ${P(hx + u * 0.6, hy - u * 0.3)}V${r1(hy + u * 0.55)}Z`;
  const sw = shaft(b.hands.R, -86, 26, 4);
  const blade = taper([[b.hands.R[0], b.hands.R[1] - 2, 2.2], [sw.top[0], sw.top[1], 0.6]]) + `M${P(b.hands.R[0] - 4, b.hands.R[1] - 1.6)}h8v1.4h-8Z`;
  const ooze = smooth([[46, 118], [44, 104], [54, 92], [66, 88], [76, 76], [86, 70], [96, 76], [100, 92], [104, 106], [112, 118]]);
  const drips = [[62, 92], [80, 82], [56, 104]].map(([x, y]) => taper([[x, y, 3], [x - 1, y + 7, 1.6], [x, y + 11, 0.5]])).join('');
  const blobs = [[34, 116, 4], [26, 118, 2.4], [130, 118, 2.2]].map(([x, y, r]) => blobPath(x, y, r)).join('');
  const pillar = (x) => `M${x} 118V18h12V118Z`;
  return svg(defs([[0, '#1a1c22'], [0.5, '#4a5058'], [0.85, '#9aa0a8'], [1, '#d8dce0']], '#eef2f6'), [
    rect('url(#sky)'), pool('pale', 120, 50, 90, '#e8eef4', 0.45), beam(150, -6, 120, 118, 6, 20, '#e8eef4', 0.18),
    path(pillar(14) + pillar(170), '#3a3e46'), path('M10 18h20v-4H10ZM166 18h20v-4h-20Z', '#2a2e36'),
    path('M36 118V50l4 -6l3 4l3 -8l2 6V118Z', '#4a4e56', 'opacity=".8"'), path('M150 118V70l3 -4l4 6l3 -3V118Z', '#4a4e56', 'opacity=".8"'),
    path('M36 60h12M36 80h12M150 86h10', 'none', 'stroke="#2a2e36" stroke-width="1"'),
    ground(116, '#5a5e66'), path('M-6 122H206V146H-6Z', '#2a2c32'), stroke('M-6 132H206M30 122l-10 24M90 122l-4 24M150 122l6 24', 0.6, '#1a1c20'),
    g('filter="url(#rim)"', [path(ooze + drips + blobs, SIL), fig(b), path(helm, SIL), solid(blade)]),
    stroke(`M${P(hx + u * 0.05, hy - u * 0.05)}h${r1(u * 0.5)}`, 0.8, '#cfd8e0'),
    path(smooth([[70, 96], [76, 90], [82, 96], [76, 100]]), '#8a96a4', 'opacity=".4"'),
    circ(72, 84, 1.2, '#dfe8f0', 'opacity=".7"'), circ(90, 100, 0.9, '#dfe8f0', 'opacity=".6"'),
    specks(R, 24, 10, 10, 190, 110, '#eef2f6', 0.3, 1, 0.6),
  ]);
}

/** Multicolor Shapeshifter: a robed shapeshifter caught mid-change into a great hawk, one arm spread as a feathered wing and a hooked beak on its face, storm-blue sky on one side and fiery sunset on the other. */
export function nshapeshifterm() {
  const R = rng(51712);
  const b = hero(92, 122, 72, { build: 1.05, stance: 0.7, robe: 0.4, armL: [0.9, 0.6, 1.6, 1.4], armR: [1.0, -0.6, 1.6, -1.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = [b.hands.R[0], b.hands.R[1]];
  const wing = spreadWing(b.hands.R[0] - u * 0.6, b.shoulderY + u * 0.3, 58, 30, 1, 7);
  const beak = `M${P(hx + u * 0.3, hy - u * 0.35)}Q${P(hx + u * 1.2, hy - u * 0.4)} ${P(hx + u * 1.25, hy + u * 0.35)}Q${P(hx + u * 0.9, hy + u * 0.05)} ${P(hx + u * 0.3, hy + u * 0.25)}Z`;
  const crest = [0, 1, 2].map((k) => taper([[hx - u * 0.2, hy - u * 0.5 + k * u * 0.25, u * 0.35], [hx - u * (1.0 + k * 0.2), hy - u * (1.0 - k * 0.2), u * 0.15], [hx - u * (1.5 + k * 0.2), hy - u * (0.8 - k * 0.3), u * 0.04]])).join('');
  const feathers = [0, 1, 2, 3].map((k) => taper([[hx + u * (0.2 - k * 0.15), b.shoulderY + u * (0.6 + k * 0.5), u * 0.5], [hx + u * (0.9 - k * 0.1), b.shoulderY + u * (1.0 + k * 0.5), u * 0.08]])).join('');
  const talon = [-1, 0, 1].map((k) => taper([[92 + u * 1.3, 121, u * 0.3], [92 + u * (1.7 + k * 0.3), 123, u * 0.06]])).join('');
  const staff = shaft(b.hands.L, -94, 20, 40);
  return svg(defs([[0, '#0a1430'], [0.5, '#3a3a6a'], [0.85, '#c06a3a'], [1, '#ffc070']], '#fff0d8', [lin('split', [[0, '#1a4a8a'], [0.5, '#3a2a4a'], [1, '#c0401a']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)', 0.55),
    pool('blue', 26, 40, 80, '#5ab0ff', 0.55), pool('sunset', 180, 90, 60, '#ff7a20', 0.5),
    path(cloud(30, 22, 28), '#0a1a3a', 'opacity=".7" filter="url(#soft)"'), zap(bolt(18, 4, 34, 60, 51722, 5, 4), 1, '#8ac8ff', '#f0f8ff'),
    peaks(R, 112, 16, 40, 6, '#2a1a2a', 'opacity=".85"'), path(flames(R, 5, 160, 200, 112, 6, 16, 3, 6), 'url(#fire)', 'opacity=".75"'),
    ground(118, '#2a1a22'), path('M-6 126Q100 120 206 126V146H-6Z', '#140c12'),
    g('filter="url(#rim)"', [solid(wing), fig(b), solid(crest + beak + feathers + talon), stroke(staff.d, 1.6)]),
    eye(hx + u * 0.2, hy - u * 0.2, u * 0.16, '#ffd040'),
    path(Array.from({ length: 8 }, () => { const x = between(R, 120, 196), y = between(R, 10, 70); return `M${P(x, y)}q3 -2 5 0q-3 1 -5 0Z`; }).join(''), '#e8e0d0', 'opacity=".6"'),
    specks(R, 14, 0, 10, 100, 110, '#bfe4ff', 0.3, 1, 0.7), specks(R, 14, 100, 10, 200, 110, '#ffc080', 0.3, 1, 0.8),
  ]);
}
