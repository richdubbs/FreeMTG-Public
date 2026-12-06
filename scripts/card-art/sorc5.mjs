// Sorceries, part 5: two-color black-green and white-green, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid, blobPath, grass } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, glyph, vortex, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsBG = () => base([[0, '#08040e'], [0.5, '#2e1440'], [1, '#3e5a20']], '#c8ffa0');
const defsWG = () => base([[0, '#4a7aa0'], [0.5, '#c0d488'], [1, '#f8e0a0']], '#fff4c8');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1, build = 0.95) => { const b = biped({ x, ground: gy, h, build, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const skull = (x, y, s, bone = '#d8ccb0', glow = '#8aff5a') => path(skullD(x, y, s), bone, `stroke="${SIL}" stroke-width=".8"`) + sockets(x, y, s, SIL) + circ(x - 2.4 * s, y + 0.6 * s, 0.6 * s, glow) + circ(x + 2.4 * s, y + 0.6 * s, 0.6 * s, glow) + stroke(`M${r1(x - 3 * s)} ${r1(y + 3.4 * s)}v${r1(1.4 * s)}M${r1(x - s)} ${r1(y + 3.4 * s)}v${r1(1.6 * s)}M${r1(x + s)} ${r1(y + 3.4 * s)}v${r1(1.6 * s)}M${r1(x + 3 * s)} ${r1(y + 3.4 * s)}v${r1(1.4 * s)}`, 0.5 * s, SIL);

/* mushrooms: a silhouette stem and a glowing cap */
const capD = (x, top, w) => `M${r1(x - w / 2)} ${r1(top)}Q${r1(x - w * 0.48)} ${r1(top - w * 0.5)} ${r1(x)} ${r1(top - w * 0.52)}Q${r1(x + w * 0.48)} ${r1(top - w * 0.5)} ${r1(x + w / 2)} ${r1(top)}Q${r1(x)} ${r1(top - w * 0.1)} ${r1(x - w / 2)} ${r1(top)}Z`;
const stemD = (x, gy, h, w, lean = 0) => taper([[x, gy, w * 0.24], [x + lean * 0.5, gy - h * 0.5, w * 0.16], [x + lean, gy - h, w * 0.14]]);
const capGlow = (x, top, w, col, spot = '#f4ffe0') => path(capD(x, top, w), col, 'filter="url(#glow)" opacity=".7"') + path(capD(x, top, w), col, `stroke="${SIL}" stroke-width=".6"`) + circ(x - w * 0.18, top - w * 0.3, w * 0.05, spot) + circ(x + w * 0.12, top - w * 0.36, w * 0.04, spot) + circ(x + w * 0.3, top - w * 0.18, w * 0.035, spot);
const deadTree = (x, gy, h, fill, dir = 1) => path(taper([[x, gy, h * 0.1], [x + dir * h * 0.05, gy - h * 0.6, h * 0.06], [x - dir * h * 0.05, gy - h, h * 0.02]]) + taper([[x + dir * h * 0.04, gy - h * 0.5, h * 0.04], [x + dir * h * 0.25, gy - h * 0.7, h * 0.025], [x + dir * h * 0.35, gy - h * 0.72, h * 0.012]]) + taper([[x, gy - h * 0.7, h * 0.03], [x - dir * h * 0.2, gy - h * 0.86, h * 0.018], [x - dir * h * 0.24, gy - h * 0.95, h * 0.01]]), fill);
const tomb = (x, gy, w, h, a = 0, fill = SIL) => path(`M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`, fill, `transform="rotate(${a} ${x} ${gy})"`);

/* animals */
const wolfP = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
const bearS = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [16, 12, 5], [18, 16, 4]]) + taper([[2, 6, 7], [0, 12, 5], [-2, 16, 4]]) + taper([[-14, 4, 8], [-18, 12, 5.4], [-20, 16, 4]]) + taper([[-6, 6, 8], [-6, 12, 5.4], [-4, 16, 4]]), SIL)}</g>`;
/** A standing deer facing right, feet on y; antlers optional. */
const deerS = (x, y, s, flip = 1, antlers = true, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-17, -15], [-13, -23], [4, -24], [14, -21], [17, -15], [11, -11], [-12, -11]]) + taper([[11, -19, 7], [16, -27, 5], [19, -32, 4.2]]) + 'M16 -35L22 -33L29 -30L30 -27.5L23 -27L18 -28Z' + 'M17 -34l-6 -4 4 4.6Z' + taper([[12, -13, 3.4], [13, -6, 2.2], [13, 0, 1.6]]) + taper([[7, -13, 3.4], [6, -6, 2.2], [7, 0, 1.6]]) + taper([[-12, -14, 4.4], [-15, -7, 2.6], [-13, 0, 1.6]]) + taper([[-7, -13, 4.2], [-8, -6, 2.4], [-6, 0, 1.6]]) + 'M-16 -21l-4 -1 3 4Z', fill)}${antlers ? stroke('M19 -35C17 -42 13 -45 9 -47M16 -41l-5 -1M14 -44l-1 -5M20 -35C22 -42 27 -46 31 -47M25 -43l3 -5M28 -45l4 -2', 1.2, fill) : ''}</g>`;
/** A galloping horse with a knight rider holding a banner lance. */
const knightHorse = (x, y, s, id, banner = '#f8f0d0') => {
  const b = biped({ x: 0, ground: 0, h: 30, build: 1.05, armL: [-0.4, 0.8, -0.8, 1.4], armR: [0.8, -0.4, 1.4, -0.9] });
  const u = b.unit, legs = taper([[0, b.hipY, u * 0.7], [u * 0.9, b.hipY + u * 1.3, u * 0.55], [u * 0.4, b.hipY + u * 2.6, u * 0.45]]);
  const [lx, ly] = b.hands.R;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g filter="url(#rim)">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + 'M24 -32l1 -5 3 4Z' + taper([[12, 2, 4], [22, 8, 3], [28, 6, 2.4]]) + taper([[8, 2, 4], [14, 12, 3], [22, 14, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.4], [-32, 12, 2.4]]) + taper([[-12, 2, 5], [-16, 12, 3.4], [-22, 16, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2], [-34, 6, 1]]), SIL)}<g transform="translate(-2 ${r1(-12 - b.hipY)})"><clipPath id="${id}"><rect x="-40" y="-60" width="80" height="${r1(b.hipY + 60)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(legs, SIL)}${path(helmOf(b), SIL)}${stroke(`M${r1(lx - 8)} ${r1(ly + 12)}L${r1(lx + 18)} ${r1(ly - 30)}`, 1.4, SIL)}${path(`M${r1(b.hands.L[0] - 4)} ${r1(b.hands.L[1] - 6)}h9v8q0 6 -4.5 9q-4.5 -3 -4.5 -9Z`, SIL)}</g></g><g transform="translate(-2 ${r1(-12 - b.hipY)})">${path(`M${r1(lx + 15.5)} ${r1(ly - 26)}l3.6 -6 10 4 -5 2 6 5Z`, banner, `stroke="${SIL}" stroke-width=".5"`)}${path(`M${r1(b.hands.L[0] - 2.6)} ${r1(b.hands.L[1] - 4.4)}h6.2v5.4q0 4 -3.1 6q-3.1 -2 -3.1 -6Z`, '#e8c860')}</g></g>`;
};
/** A tree-giant of bark and root, feet at (x, gy), drawn in units where it stands about 120 tall before scaling by s.
 * o: { armL, armR: [[x, y, w]...] branch arms from the shoulders; crown: 'leaf' | 'antler'; lift: -1 / 1 raises that foot, roots dangling torn from the soil, 0 keeps both planted }.
 * Returns { body } for the rim group and { over } with glowing eyes and bark cracks drawn on top. */
const treant = (x, gy, s, o) => {
  const lift = o.lift ?? 0;
  const tw = (P, Q, len) => { const a = Math.atan2(P[1] - Q[1], P[0] - Q[0]); return [-0.7, 0, 0.6].map((k) => taper([[P[0], P[1], 2.4], [P[0] + Math.cos(a + k) * len, P[1] + Math.sin(a + k) * len, 0.8]])).join(''); };
  const arm = (pts) => taper(pts) + tw(pts[pts.length - 1], pts[pts.length - 2], 9) + taper([[pts[1][0], pts[1][1], 3], [pts[1][0] + (pts[2][1] - pts[1][1]) * 0.5, pts[1][1] - 8, 1]]);
  const leg = (d) => d === lift
    ? taper([[d * 7, -44, 15], [d * 14, -28, 12], [d * 20, -14, 10], [d * 22, -10, 10]]) + [[-6, 8, 6], [2, 16, 4], [10, 14, 6]].map(([dx, dy, ex]) => taper([[d * 22, -10, 7], [d * (22 + dx * 0.5), -10 + dy * 0.6, 3.6], [d * (22 + dx + ex * 0.3), -10 + dy, 1.2]])).join('')
    : taper([[d * 7, -44, 15], [d * 11, -24, 12], [d * 13, -6, 11], [d * 14, 0, 12]]) + [[-20, 3], [-6, 6], [10, 4], [22, 2]].map(([dx, dy]) => taper([[d * 14, -2, 7], [d * 14 + dx * 0.5, dy * 0.6, 3.4], [d * 14 + dx, dy, 1]])).join('');
  const torso = smooth([[-13, -40], [-15, -56], [-12, -70], [-16, -80], [-6, -86], [6, -86], [16, -80], [12, -70], [15, -56], [13, -40], [0, -36]]);
  const br = [[[0, -84, 9], [-10, -96, 5], [-20, -106, 2]], [[0, -84, 8], [1, -100, 4], [-2, -114, 1.6]], [[0, -84, 9], [11, -96, 5], [22, -104, 2]], [[-4, -88, 4.4], [-16, -92, 2.2], [-27, -90, 1]], [[4, -88, 4.4], [18, -92, 2.2], [29, -89, 1]]];
  let crown = br.map((pts) => taper(pts) + tw(pts[2], pts[1], 7)).join('');
  if (o.crown !== 'antler') {
    const R = rng(o.seed ?? 7);
    for (const [cx, cy, n] of [[-21, -108, 4], [-2, -116, 4], [23, -106, 4], [-28, -92, 3], [30, -91, 3], [-10, -100, 2], [11, -100, 2]]) for (let i = 0; i < n; i++) crown += blobPath(cx + between(R, -6, 6), cy + between(R, -5, 4), between(R, 3, 4.6));
  }
  const body = `<g transform="translate(${x} ${gy}) scale(${s})">${solid(leg(-1) + leg(1) + torso + arm(o.armL) + arm(o.armR) + crown)}</g>`;
  const over = `<g transform="translate(${x} ${gy}) scale(${s})">${stroke('M-8 -44q-2 -12 1 -22q2 -8 -1 -14M7 -42q3 -14 -1 -26M2 -56q-1 -8 2 -14M-10 -30q-1 -10 -3 -18M10 -30q2 -10 3 -16', 0.9, o.bark ?? '#4a3a24', 'opacity=".8"')}${eye(-4.6, -74, 1.5, o.eye ?? '#fff07a')}${eye(4.6, -74, 1.5, o.eye ?? '#fff07a', -1)}${stroke('M-3 -66q3 1.4 6 0', 1, o.eye ?? '#fff07a', 'opacity=".7"')}</g>`;
  return { body, over, at: (px, py) => [x + px * s, gy + py * s] };
};

/* ------------------------------------------------------------------ black-green */

/** BG sorcery 1: a half-buried skull on the dark forest floor with a glowing green toadstool sprouting from its crown and a tiny one from its eye. */
export function sbg1() {
  const R = rng(95101);
  return svg(defsBG(), [
    rect('url(#sky)'), moon(160, 26, 7, '#e0c8ff', 2), pool('v', 100, 100, 70, '#7a3aa8', 0.45),
    deadTree(22, 118, 90, '#1a0e22', 1), deadTree(178, 118, 80, '#1a0e22', -1), deadTree(48, 118, 50, '#24142e', -1),
    ground(116, '#1a1612'), ridge(R, 118, 1.5, 8, '#120e0c'),
    pool('m', 100, 108, 34, '#8aff5a', 0.3),
    g('filter="url(#rim)"', [path(stemD(104, 88, 24, 28, 3) + stemD(84, 108, 9, 10, -3) + stemD(136, 118, 14, 12, 2), SIL)]),
    skull(96, 104, 3),
    stroke('M80 98q4 -8 12 -10M108 90q6 2 8 8', 1.6, '#5ab83a'),
    capGlow(107, 64, 28, '#9aff6a'), capGlow(81, 99, 10, '#b88aff'), capGlow(138, 104, 12, '#9aff6a'),
    specks(R, 30, 70, 30, 140, 100, '#c8ff9a', 0.3, 1.1), sparkles(R, 5, 80, 30, 130, 60, '#e8ffd0', 1.6),
  ]);
}

/** BG sorcery 2: a cowled rot-witch kneeling at a mossy grave, her palm glowing over the mound as a skeletal hand and green shoots claw up out of the earth. */
export function sbg2() {
  const R = rng(95102);
  const w = kneelR(70, 118, 60, 1, { armL: [-0.2, 1.2, -0.6, 2.2], armR: [1.0, 0.6, 2.4, 1.0] });
  const [hx, hy] = w.b.hands.R;
  return svg(defsBG(), [
    rect('url(#sky)'), moon(40, 26, 9, '#e8d8ff', 2.4), path(cloud(150, 30, 30), '#3a1a4a', 'opacity=".6" filter="url(#smoke)"'),
    deadTree(176, 116, 84, '#1a0e22', -1), tomb(160, 116, 14, 26, 6, '#2a2032'),
    ground(116, '#1c1812'), path('M104 118Q130 100 160 118Z', '#2a2418'), stroke('M108 114q10 -6 20 -6M140 108q8 2 14 6', 1.6, '#4a8a2a'),
    pool('h', hx + 8, hy + 6, 22, '#8aff5a', 0.6),
    g('filter="url(#rim)"', [w.svg, path(cowl(w.b, 1), SIL)]),
    // the skeletal hand rising from the mound
    path(taper([[130, 112, 4], [132, 98, 3]]) + taper([[132, 98, 1.4], [126, 88, 1]]) + taper([[132, 98, 1.4], [130, 85, 1]]) + taper([[133, 98, 1.4], [135, 85, 1]]) + taper([[134, 99, 1.4], [140, 88, 1]]) + taper([[131, 101, 1.4], [124, 97, 1]]), '#e0d4b8', `stroke="${SIL}" stroke-width=".5"`),
    ...[[116, 110], [146, 112], [122, 106]].map(([x, y], i) => stroke(`M${x} ${y}q${i % 2 ? 3 : -3} -6 ${i % 2 ? -1 : 2} -12`, 1.2, '#7aea4a')).join(''),
    stroke(`M${r1(hx + 4)} ${r1(hy + 2)}L128 98M${r1(hx + 6)} ${r1(hy + 4)}L136 100`, 0.8, '#c8ff9a', 'opacity=".7" stroke-dasharray="2 2"'),
    specks(R, 26, 100, 70, 170, 118, '#b8ff8a', 0.3, 1.1),
  ]);
}

/** BG sorcery 3: a hunched swamp hag stirring a great cauldron of bubbling green rot with a long paddle, violet fumes curling up into skull shapes. */
export function sbg3() {
  const R = rng(95103);
  const hag = robed(64, 120, 62, { armL: [-0.8, 0.6, -1.6, 0.6], armR: [1.2, 0.2, 2.6, -0.2] }, 1);
  const [hx, hy] = hag.b.hands.R;
  return svg(defsBG(), [
    rect('url(#sky)'), deadTree(20, 120, 96, '#160c1e', 1), deadTree(186, 120, 90, '#160c1e', -1),
    path(`M-6 120H206V146H-6Z`, '#1a2414'), stroke('M10 128h30M60 132h40M130 126h30M150 136h40', 0.8, '#5a7a3a', 'opacity=".6"'),
    pool('c', 126, 86, 40, '#8aff5a', 0.5),
    path(smooth([[118, 74], [104, 60], [110, 44], [126, 40], [134, 28], [146, 34], [140, 50], [132, 62], [130, 74]]), '#a86ad8', 'opacity=".45" filter="url(#smoke)"'),
    `<g opacity=".7">${path(skullD(124, 38, 1.6), '#c89af0')}${sockets(124, 38, 1.6, '#2a1040')}${path(skullD(146, 20, 1.1), '#c89af0')}${sockets(146, 20, 1.1, '#2a1040')}</g>`,
    g('filter="url(#rim)"', [hag.svg, path('M104 88H150Q154 110 138 120H116Q100 110 104 88Z', SIL), path('M110 120l-4 6h6ZM144 120l4 6h-6Z', SIL), stroke(`M${r1(hx - 4)} ${r1(hy - 4)}L132 96`, 2.2, SIL)]),
    path('M106 88Q127 80 148 88Q127 94 106 88Z', '#8aff5a'), path('M106 88Q127 80 148 88', 'none', 'stroke="#d8ffb0" stroke-width="1"'),
    ...[[114, 84, 3], [124, 82, 4], [138, 84, 3], [130, 80, 2]].map(([x, y, r]) => circ(x, y, r, 'none', 'stroke="#d8ffb0" stroke-width=".8"')).join(''),
    path(stemD(30, 120, 10, 12) + stemD(176, 120, 12, 12, -2), SIL), capGlow(30, 110, 12, '#b88aff'), capGlow(174, 108, 14, '#9aff6a'),
    eye(hag.b.head[0] + 2, hag.b.head[1] + 1, 1, '#9aff6a'),
    specks(R, 30, 90, 30, 170, 90, '#c8ff9a', 0.3, 1.1),
  ]);
}

/** BG sorcery 4: a hulking mud-and-moss beast heaving itself up out of a black swamp, mud streaming off its arms and glowing toadstools sprouting from its shoulders. */
export function sbg4() {
  const R = rng(95104);
  const t = biped({ x: 100, ground: 156, h: 124, build: 1.6, stance: 1.0, armL: [1.0, 0.4, 1.6, -1.2], armR: [1.0, 0.4, 1.6, -1.2] });
  const u = t.unit, [hx, hy] = t.head;
  const drips = [t.hands.L, t.hands.R, [hx - u * 1.8, t.shoulderY + u * 0.4], [hx + u * 1.8, t.shoulderY + u * 0.4]].map(([x, y], i) => taper([[x, y, 3], [x + (i % 2 ? 1 : -1), y + 12 + i * 3, 1.6], [x, y + 20 + i * 4, 0.6]])).join('');
  return svg(defsBG(), [
    rect('url(#sky)'), moon(100, 30, 10, '#e8ffd0', 3),
    deadTree(18, 112, 80, '#160c1e', 1), deadTree(184, 112, 74, '#160c1e', -1), deadTree(40, 112, 44, '#20142a', 1), deadTree(162, 112, 40, '#20142a', -1),
    g('filter="url(#rim)"', [fig(t), path(drips, SIL), path(`M${r1(hx - u * 2.2)} ${r1(t.shoulderY + u * 0.2)}Q${r1(hx)} ${r1(hy - u * 1.2)} ${r1(hx + u * 2.2)} ${r1(t.shoulderY + u * 0.2)}Z`, SIL), path(stemD(hx - u * 1.7, t.shoulderY, 10, 12, -2) + stemD(hx + u * 1.9, t.shoulderY + 1, 8, 10, 2) + stemD(hx + u * 1.2, t.shoulderY - 2, 6, 7, 1), SIL)]),
    capGlow(hx - u * 1.7 - 2, t.shoulderY - 10, 12, '#9aff6a'), capGlow(hx + u * 1.9 + 2, t.shoulderY - 7, 10, '#b88aff'), capGlow(hx + u * 1.2 + 1, t.shoulderY - 8, 7, '#9aff6a'),
    eye(hx - 3, hy + 2, 1.6, '#c8ff6a'), eye(hx + 3, hy + 2, 1.6, '#c8ff6a', -1),
    stroke(`M${r1(hx - 12)} ${r1(t.shoulderY + 14)}q4 10 0 20M${r1(hx + 10)} ${r1(t.shoulderY + 12)}q-4 12 2 24`, 1.4, '#4a8a2a', 'opacity=".8"'),
    path('M-6 112H206V146H-6Z', '#141a10', 'opacity=".95"'), path('M50 112Q100 104 150 112Q100 118 50 112Z', '#2a3a1a'),
    stroke('M40 116q30 4 60 0q30 -4 60 0M20 124q40 6 80 0q40 -6 80 0M30 134h40M130 134h40', 0.8, '#7ac84a', 'opacity=".5"'),
    specks(R, 30, 0, 40, 200, 112, '#c8ff9a', 0.3, 1.1),
  ]);
}

/** BG sorcery 5: a cowled grave-druid with raised staff in an overgrown graveyard, calling two rotting, ribbed wolves risen from the vine-covered graves at her sides. */
export function sbg5() {
  const R = rng(95105);
  const d = robed(100, 104, 58, { armL: [-0.6, 0.6, -1.0, 1.6], armR: [0.8, -0.8, 1.2, -2.2] }, 1);
  const [sx, sy] = d.b.hands.R;
  const ribs = (x, y, s, f) => stroke(`M${r1(x - 10 * s * f)} ${r1(y - 9 * s)}v${r1(10 * s)}M${r1(x - 4 * s * f)} ${r1(y - 10 * s)}v${r1(11 * s)}M${r1(x + 2 * s * f)} ${r1(y - 10 * s)}v${r1(11 * s)}`, 1, '#9aff6a', 'opacity=".85"');
  return svg(defsBG(), [
    rect('url(#sky)'), moon(156, 24, 8, '#d8ffb8', 2.6), pool('gl', 100, 110, 60, '#8aff5a', 0.25),
    deadTree(100, 92, 60, '#1c1026', 1), tomb(64, 98, 10, 18, -6, '#2a2034'), tomb(136, 98, 10, 16, 8, '#2a2034'), tomb(84, 96, 8, 12, 0, '#2a2034'),
    ground(104, '#1c1812'), `<ellipse cx="100" cy="112" rx="74" ry="9" fill="none" stroke="#8aff5a" stroke-width="1" opacity=".8"/><ellipse cx="100" cy="112" rx="60" ry="6.5" fill="none" stroke="#8aff5a" stroke-width=".5" stroke-dasharray="2 2" opacity=".7"/>`,
    path('M14 132Q40 116 66 132ZM134 132Q160 116 186 132Z', '#2a2418'),
    g('filter="url(#rim)"', [d.svg, stroke(`M${r1(sx)} ${r1(sy - 10)}L${r1(sx - 6)} 104`, 2, SIL), wolfP(54, 116, 0.72, -1), wolfP(146, 116, 0.72, 1), tomb(24, 132, 12, 22, -12), tomb(178, 132, 12, 20, 10)]),
    ribs(54, 116, 0.72, -1), ribs(146, 116, 0.72, 1), circ(54 - 31 * 0.72, 116 - 16 * 0.72, 1.2, '#c8ff6a'), circ(146 + 31 * 0.72, 116 - 16 * 0.72, 1.2, '#c8ff6a'),
    pool('st', sx, sy - 12, 12, '#9aff6a', 0.9), circ(sx, sy - 12, 2.4, '#e8ffd0'),
    stroke('M14 132q6 -10 2 -18M30 130q-4 -8 2 -14M170 132q-6 -10 0 -16M186 130q4 -8 -2 -14', 1.2, '#5ab83a'),
    specks(R, 30, 20, 30, 180, 130, '#c8ff9a', 0.3, 1.1),
  ]);
}

/** BG sorcery 6: a forest of giant glowing toadstools bursting up overnight over a ruined village, spore clouds drifting under a violet moon while tiny villagers flee. */
export function sbg6() {
  const R = rng(95106);
  const ms = [[34, 116, 64, 44, -4, '#9aff6a'], [92, 116, 90, 58, 4, '#b88aff'], [152, 116, 70, 48, -3, '#9aff6a'], [186, 116, 40, 26, 2, '#b88aff'], [62, 116, 34, 22, 2, '#c8ff8a']];
  return svg(defsBG(), [
    rect('url(#sky)'), moon(150, 20, 9, '#e8d8ff', 2.6), path(cloud(60, 40, 40) + cloud(150, 54, 36), '#8a4ab8', 'opacity=".35" filter="url(#smoke)"'),
    ridge(R, 106, 3, 6, '#1e1428'),
    g('filter="url(#rim)"', [path(ms.map(([x, gy, h, w, l]) => stemD(x, gy, h, w, l)).join(''), SIL), path('M110 116v-10l6 -6 6 6v10ZM124 116v-8h10v8ZM10 116v-8l5 -5 5 5v8ZM170 116v-7l4 -4 4 4v7Z', SIL)]),
    ...ms.map(([x, gy, h, w, l, c]) => capGlow(x + l, gy - h, w, c)).join(''),
    ground(116, '#14120e'), troop(R, 132, 152, 118, 5, '#0b0a0c'), troop(R, 40, 52, 118, 4, '#0b0a0c'),
    path(cloud(100, 100, 26) + cloud(30, 104, 18) + cloud(170, 102, 20), '#9aff6a', 'opacity=".22" filter="url(#smoke)"'),
    specks(R, 70, 0, 10, 200, 116, '#d8ffb0', 0.3, 1.2),
  ]);
}

/** BG sorcery 7: a colossal rotting tree-giant of black bark and root lumbering out of a misty swamp, bare antler-like branches for a crown, moss and glowing fungus hanging from its branch arms, a hollow of green rot-light in its chest, crows wheeling round it and tiny dead trees at its root feet. */
export function sbg7() {
  const R = rng(95107);
  const t = treant(100, 124, 0.92, { crown: 'antler', armL: [[-14, -78, 9], [-26, -70, 7], [-33, -56, 5], [-36, -44, 3]], armR: [[14, -78, 9], [25, -86, 7], [34, -96, 5], [40, -104, 3]], eye: '#c8ff6a', bark: '#2a3a1a' });
  const crow = (x, y, s) => `M${r1(x - 4 * s)} ${r1(y - 2 * s)}Q${r1(x - 2 * s)} ${r1(y - 1 * s)} ${r1(x)} ${r1(y + s)}Q${r1(x + 2 * s)} ${r1(y - s)} ${r1(x + 4 * s)} ${r1(y - 2 * s)}Q${r1(x + 2 * s)} ${r1(y)} ${r1(x)} ${r1(y + 2 * s)}Q${r1(x - 2 * s)} ${r1(y)} ${r1(x - 4 * s)} ${r1(y - 2 * s)}Z`;
  const moss = [[-26, -70, 12], [-33, -58, 16], [-20, -73, 9], [25, -86, 10], [32, -94, 8], [-12, -80, 10], [12, -80, 12], [-6, -95, 8], [8, -96, 7]].map(([px, py, L]) => { const [ax, ay] = t.at(px, py); return `M${r1(ax)} ${r1(ay)}q${r1(between(R, -2, 2))} ${r1(L / 2)} ${r1(between(R, -1, 1))} ${r1(L)}`; }).join('');
  const [cx, cy] = t.at(0, -56), [s1x, s1y] = t.at(-12, -80), [s2x, s2y] = t.at(14, -78), [lx, ly] = t.at(-36, -44);
  return svg(defsBG(), [
    rect('url(#sky)'), moon(164, 26, 8, '#e8ffd0', 3), path(cloud(40, 50, 30), '#4a2a5a', 'opacity=".5" filter="url(#smoke)"'),
    g('', Array.from({ length: 5 }, (_, i) => deadTree(10 + i * 46 + between(R, -4, 4), 120, between(R, 30, 44), '#1c1026', i % 2 ? 1 : -1))),
    ground(120, '#1a1a12'), path('M-6 126H206V146H-6Z', '#141a12'),
    g('filter="url(#rim)"', [t.body, path(stemD(s1x, s1y + 2, 6, 9, -2) + stemD(s2x, s2y + 2, 5, 8, 2) + stemD(lx + 2, ly + 2, 5, 8, 0), SIL)]),
    t.over, stroke(moss, 1.2, '#5ab83a', 'opacity=".9"'),
    `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="6" ry="9" fill="#6aff3a" opacity=".55" filter="url(#glow)"/><ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="3.6" ry="6.4" fill="#0e1a08"/>`, stroke(`M${r1(cx - 3)} ${r1(cy - 4)}h6M${r1(cx - 3.4)} ${r1(cy)}h6.8M${r1(cx - 3)} ${r1(cy + 4)}h6`, 0.8, '#b8ff8a'),
    capGlow(s1x - 2, s1y - 4, 9, '#9aff6a'), capGlow(s2x + 2, s2y - 3, 8, '#b88aff'), capGlow(lx + 2, ly - 3, 8, '#9aff6a'),
    path([[30, 34, 1.2], [46, 24, 1], [160, 56, 1.3], [176, 44, 0.9], [22, 60, 0.8], [146, 18, 0.8]].map(([x, y, s]) => crow(x, y, s)).join(''), SIL),
    path(cloud(24, 128, 16) + cloud(176, 128, 18), '#8a6aa8', 'opacity=".35" filter="url(#smoke)"'), stroke('M10 134q40 4 80 0q40 -4 100 0', 0.8, '#7ac84a', 'opacity=".5"'),
    g('', [deadTree(36, 128, 14, '#0e0a12', 1), deadTree(166, 128, 16, '#0e0a12', -1)]),
    specks(R, 40, 0, 10, 200, 120, '#c8ff9a', 0.3, 1.1),
  ]);
}

/** BG sorcery 8+: a world-sized rot wurm bursting up out of a graveyard plain, its ringed body arching over a tiny town, maw wide with teeth, earth, bones and tombstones flung into a sickly green-violet sky. */
export function sbg8() {
  const R = rng(95108);
  const body = taper([[30, 150, 40], [36, 110, 38], [52, 70, 34], [80, 42, 30], [112, 30, 26], [140, 36, 22]]);
  const head = smooth([[132, 22], [152, 18], [176, 26], [186, 38, 0], [168, 40], [156, 44], [178, 54, 0], [160, 60], [140, 54], [128, 46]]);
  return svg(defsBG(), [
    rect('url(#sky)'), moon(60, 22, 9, '#d8ffb0', 3), rays(150, 40, 20, 120, 24, '#9aff6a', 0.8, 0.25),
    ridge(R, 112, 4, 6, '#1e1428'), troop(R, 110, 190, 120, 4, '#2a1a34'),
    path('M120 122v-10l5 -5 5 5v10ZM134 122v-14l4 -6 4 6v14ZM146 122v-8h10v8ZM160 122v-10l5 -5 5 5v10Z', '#24182e'),
    ground(122, '#1a1612'), path('M0 122Q30 96 70 122Z', '#2a2418'),
    g('filter="url(#rim)"', [path(body + head, SIL), ...[[44, 96], [58, 66], [86, 44], [120, 34]].map(([x, y]) => tomb(x, y, 1, 1)).join(''), tomb(100, 84, 8, 14, 30), tomb(176, 92, 7, 12, -40), tomb(20, 84, 8, 12, -20)]),
    stroke('M24 130q14 -6 28 0M28 108q12 -6 24 2M40 84q12 -4 22 4M62 60q10 -2 18 8M90 42q8 0 14 10M116 32q8 2 10 12', 1.4, '#7ac84a', 'opacity=".75"'),
    path('M156 44L160 40L164 44L168 40L172 44L176 40L180 42L168 40L156 44ZM160 60L163 54L166 60L170 54L172 58Z', '#e8e0c8'), path('M150 46Q166 46 180 42L168 52Q158 56 150 50Z', '#6aff3a', 'opacity=".7" filter="url(#glow)"'),
    eye(150, 28, 1.6, '#c8ff6a'), eye(162, 26, 1.4, '#c8ff6a'),
    ...[[96, 70, 3], [110, 60, 2.4], [170, 76, 2.6], [82, 26, 2], [186, 60, 2]].map(([x, y, s]) => path(`M${x} ${y}l${s} ${-s}l${s} ${s}l${-s} ${s}Z`, '#3a2a1a')).join(''),
    stroke('M98 98l8 -4M104 94l2 -3M104 94l3 2M178 70l8 2M70 30l6 -4', 1.2, '#e0d4b8'),
    path(cloud(40, 126, 22) + cloud(80, 128, 16), '#5a4a3a', 'opacity=".6" filter="url(#smoke)"'),
    specks(R, 40, 0, 0, 200, 120, '#c8ff9a', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ white-green */

/** WG sorcery 1: a young druid kneeling in a sunlit meadow, cupping a single glowing seed from which a bright green sprout uncurls. */
export function swg1() {
  const R = rng(95201);
  const k = kneelR(86, 118, 58, 1, { armL: [-0.8, 1.2, -1.6, 1.9], armR: [0.8, 1.2, 1.8, 1.8] });
  const [hx, hy] = k.b.hands.R;
  return svg(defsWG(), [
    rect('url(#sky)'), circ(150, 30, 14, '#fff8d8', 'filter="url(#glow)"'), rays(150, 30, 16, 80, 16, '#fff4c8', 0.8, 0.4), beam(150, 30, hx + 4, hy, 4, 14, '#fffbe0', 0.25),
    ridge(R, 100, 3, 5, '#7a9a4a'), g('', Array.from({ length: 6 }, (_, i) => oak(R, 10 + i * 36, 102, between(R, 16, 24), '#4a6a2a'))),
    ground(116, '#5a7a2a'), grass(R, 116, 124, 60, '#3a5a1a', 3, 7),
    pool('s', hx + 4, hy - 4, 18, '#fff4a0', 0.8),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, 1), SIL)]),
    stroke(`M${r1(hx + 4)} ${r1(hy - 2)}q-3 -10 3 -18q5 -6 2 -12`, 2.4, '#8ae84a', 'filter="url(#glow)"'), stroke(`M${r1(hx + 4)} ${r1(hy - 2)}q-3 -10 3 -18q5 -6 2 -12`, 1.6, '#c8ff8a'), path(`M${r1(hx + 7)} ${r1(hy - 18)}q12 -6 15 3q-9 3 -15 -3ZM${r1(hx + 4)} ${r1(hy - 11)}q-12 -6 -15 3q9 3 15 -3Z`, '#a8ff6a', `stroke="#3a7a1a" stroke-width=".5"`),
    circ(hx + 4, hy - 1, 2.4, '#fff8c0'), circ(hx + 4, hy - 1, 1.2, '#ffffff'),
    ...[[30, 124, '#fff8e0'], [150, 126, '#f8d8ff'], [176, 122, '#fff8e0'], [120, 128, '#ffe8a0']].map(([x, y, c]) => circ(x, y, 1.8, c)).join(''),
    sparkles(R, 8, hx - 20, hy - 40, hx + 30, hy, '#fffbe0', 1.8),
  ]);
}

/** WG sorcery 2: a white-cowled druid laying a blessing hand on the brow of a calm stag in a sacred glade, golden light pouring down on them both. */
export function swg2() {
  const R = rng(95202);
  const dr = robed(70, 120, 64, { armL: [-0.4, 1.2, -0.6, 2.4], armR: [1.0, 0.4, 2.4, 1.0] }, 1);
  const [hx, hy] = dr.b.hands.R;
  return svg(defsWG(), [
    rect('url(#sky)'), beam(100, -4, 100, 120, 14, 50, '#fff8d8', 0.35), pool('a', 100, 70, 50, '#fff4c0', 0.5),
    g('', Array.from({ length: 5 }, (_, i) => oak(R, i < 2 ? 8 + i * 22 : 150 + (i - 2) * 22, 120, between(R, 60, 80), '#3a5a20'))),
    ground(118, '#5a7a2a'), grass(R, 118, 126, 50, '#3a5a1a', 3, 7),
    g('filter="url(#rim)"', [dr.svg, deerS(hx + 27, 120, 1.55, -1)]),
    pool('h', hx, hy - 2, 10, '#fffbe0', 0.9), sparkles(R, 10, 50, 30, 150, 100, '#fffbe0', 2),
    ...[[30, 126], [160, 124], [180, 130], [120, 130]].map(([x, y]) => circ(x, y, 1.6, '#fff8e0')).join(''),
  ]);
}

/** WG sorcery 3: two villagers at a harvest festival lifting great sheaves of glowing wheat toward a huge golden harvest sun, lantern strings and banners above the field. */
export function swg3() {
  const R = rng(95203);
  const a = biped({ x: 70, ground: 120, h: 60, build: 1.0, stance: 0.9, armL: [-0.6, -1.2, -0.4, -2.6], armR: [0.6, -1.2, 0.4, -2.6] });
  const b = biped({ x: 134, ground: 120, h: 54, build: 0.9, stance: 0.7, robe: 0.7, armL: [-0.8, -0.8, -1.4, -2.0], armR: [1.0, -0.4, 2.0, -1.0] });
  const sheaf = (x, y, s, a2) => { const st = Array.from({ length: 9 }, (_, i) => { const k = (i - 4) / 4; return `M${r1(k * 2)} 10L${r1(k * 9)} -20`; }).join(''); const heads = Array.from({ length: 9 }, (_, i) => { const k = (i - 4) / 4, x2 = k * 9, y2 = -20 - (1 - Math.abs(k)) * 3; return `<ellipse cx="${r1(x2)}" cy="${r1(y2 - 3)}" rx="1.6" ry="4" transform="rotate(${r1(k * 20)} ${r1(x2)} ${r1(y2 - 3)})" fill="#ffe27a" stroke="${SIL}" stroke-width=".4"/>`; }).join(''); return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${a2}) scale(${s})">${path('M-5 -20Q0 -24 5 -20', 'none', 'stroke="#fff4a0" stroke-width="6" opacity=".4" filter="url(#glow)"')}${stroke(st, 1, '#c89a3a')}${heads}${stroke('M-3 -2h6', 2.2, '#8a5a2a')}</g>`; };
  const ah = [(a.hands.L[0] + a.hands.R[0]) / 2, (a.hands.L[1] + a.hands.R[1]) / 2];
  return svg(defsWG(), [
    rect('url(#sky)'), circ(100, 70, 34, '#ffe8a0', 'filter="url(#glow)"'), circ(100, 70, 30, '#ffd870'), rays(100, 70, 34, 120, 28, '#fff0b0', 1, 0.45),
    stroke('M-6 20Q50 42 100 24Q150 42 206 18', 0.6, SIL), ...[[14, 26, '#e84a3a'], [40, 34, '#fff8e0'], [66, 32, '#e8c040'], [134, 32, '#e84a3a'], [160, 34, '#fff8e0'], [186, 24, '#e8c040']].map(([x, y, c]) => path(`M${x - 3} ${y}h6l-3 6Z`, c)).join(''),
    ...[[28, 30], [52, 34], [148, 34], [172, 30]].map(([x, y]) => circ(x, y + 3, 1.8, '#ffe070') + circ(x, y + 3, 4, '#ffe070', 'opacity=".3"')).join(''),
    ridge(R, 104, 2, 6, '#9a8a3a'), ground(116, '#b8962a'),
    g('', Array.from({ length: 40 }, (_, i) => stroke(`M${r1(i * 5.2)} 140l${r1(between(R, -1, 1))} ${r1(-between(R, 14, 22))}`, 0.8, '#5a4a14'))),
    g('filter="url(#rim)"', [fig(a), fig(b), path(cowl(b, -1), SIL)]),
    sheaf(ah[0], ah[1] - 4, 1.3, 0), sheaf(b.hands.R[0] + 2, b.hands.R[1] - 2, 1.1, 24),
    pool('sh', ah[0], ah[1] - 20, 14, '#fff4a0', 0.6),
    specks(R, 30, 20, 40, 180, 116, '#fff4c0', 0.3, 1.1),
  ]);
}

/** WG sorcery 4: an armored knight kneeling with sword planted before a vast sacred oak, golden light streaming from a hollow in its trunk over him. */
export function swg4() {
  const R = rng(95204);
  const k = kneelR(64, 120, 60, 1, { armL: [-0.6, 1.2, -1.4, 1.8], armR: [1.2, 0.6, 2.4, 1.2] });
  const [sx, sy] = k.b.hands.R;
  const trunk = path('M134 122Q140 90 138 70L130 56L140 60L146 46L152 60L162 52L156 70Q154 96 166 122Z', SIL);
  let crown = '';
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; crown += blobPath(150 + Math.cos(a) * 42, 44 + Math.sin(a) * 26, 18 + (i % 3) * 4); }
  crown += blobPath(150, 40, 28);
  return svg(defsWG(), [
    rect('url(#sky)'), pool('t', 150, 70, 70, '#fff4c0', 0.55),
    g('', Array.from({ length: 4 }, (_, i) => pine(10 + i * 22, 118, between(R, 30, 44), '#4a6a3a'))),
    ground(120, '#5a7a2a'), grass(R, 120, 128, 50, '#3a5a1a', 3, 7),
    g('filter="url(#rim)"', [trunk, path(crown, SIL), path(taper([[136, 120, 4], [122, 124, 2.4], [112, 122, 1]]) + taper([[164, 120, 4], [178, 124, 2.4], [190, 122, 1]]), SIL), k.svg, path(helmOf(k.b), SIL), path(blade(sx, sy - 4, 90, 124 - sy, 2.6), SIL), stroke(`M${r1(sx - 5)} ${r1(sy + 1)}h10`, 1.8, SIL)]),
    path('M144 104Q150 84 156 104Z', '#fff8c8', 'filter="url(#glow)"'), path('M146 104Q150 90 154 104Z', '#ffffff'),
    beam(150, 96, 76, 80, 6, 26, '#fff4b0', 0.35),
    sparkles(R, 14, 70, 20, 200, 110, '#fffbe0', 2), specks(R, 20, 110, 10, 200, 60, '#d8ff9a', 0.4, 1.4),
  ]);
}

/** WG sorcery 5: a knight on a galloping horse charging across a sunlit meadow with banner lance raised, a great brown bear running at his side. */
export function swg5() {
  const R = rng(95205);
  return svg(defsWG(), [
    rect('url(#sky)'), circ(40, 30, 12, '#fff8d8', 'filter="url(#glow)"'), path(cloud(150, 28, 26), '#ffffff', 'opacity=".6"'),
    ridge(R, 92, 3, 5, '#8aa45a'), g('', Array.from({ length: 7 }, (_, i) => oak(R, 6 + i * 32, 96, between(R, 16, 24), '#4a6a2a'))),
    ground(110, '#6a8a2a'), grass(R, 110, 140, 70, '#4a6a1a', 3, 7),
    `<g filter="url(#rim)">${bearS(44, 116, 1.05, 1)}</g>`, eye(44 + 30 * 1.05, 116 - 13 * 1.05, 0.8, '#ffe04a'),
    knightHorse(136, 100, 1.55, 'kh1'),
    path(cloud(40, 126, 10) + cloud(140, 126, 10), '#e8d8a0', 'opacity=".5" filter="url(#smoke)"'),
    sparkles(R, 10, 20, 20, 190, 80, '#fffbe0', 1.8),
  ]);
}

/** WG sorcery 6: three tree-giants of bark and branch tearing their root feet up out of the soil to march to war, leafy crowns in the sunbeams, a column of tiny banner-bearing knights marching before them. */
export function swg6() {
  const R = rng(95206);
  const ts = [
    treant(38, 122, 0.74, { lift: 1, seed: 61, armL: [[-14, -78, 9], [-22, -66, 7], [-25, -54, 5], [-25, -44, 3]], armR: [[14, -78, 9], [22, -90, 7], [26, -102, 5], [26, -112, 3]] }),
    treant(100, 122, 0.86, { lift: -1, seed: 62, armL: [[-14, -78, 9], [-24, -88, 7], [-30, -98, 5], [-32, -108, 3]], armR: [[14, -78, 9], [23, -68, 7], [26, -56, 5], [27, -46, 3]] }),
    treant(163, 122, 0.76, { lift: 1, seed: 63, armL: [[-14, -78, 9], [-22, -68, 7], [-26, -56, 5], [-26, -46, 3]], armR: [[14, -78, 9], [21, -66, 7], [24, -54, 5], [24, -44, 3]] }),
  ];
  const holes = ts.map((t, i) => { const [hx, hy] = t.at((i === 1 ? -1 : 1) * 22, 2); return `<ellipse cx="${r1(hx)}" cy="${r1(hy)}" rx="7" ry="2" fill="#2a1a0a"/>` + Array.from({ length: 7 }, () => path(`M${r1(hx + between(R, -8, 8))} ${r1(hy - between(R, 2, 16))}l1.6 -1 1 1.6 -1.6 1Z`, '#5a3a1a')).join(''); }).join('');
  return svg(defsWG(), [
    rect('url(#sky)'), ...[[40, 14], [100, 18], [160, 14]].map(([x, w]) => beam(x + 20, -4, x - 10, 130, w * 0.4, w, '#fff8d8', 0.25)).join(''),
    g('', Array.from({ length: 9 }, (_, i) => pine(i * 24 + 4, 114, between(R, 34, 50), '#6a8a5a'))),
    ground(118, '#4a6a22'), grass(R, 118, 130, 40, '#3a5a1a', 2, 5), holes,
    g('filter="url(#rim)"', ts.map((t) => t.body)),
    ...ts.map((t) => t.over).join(''),
    specks(R, 30, 10, 10, 190, 50, '#d8ff8a', 0.4, 1.2),
    path('M-6 132H206V146H-6Z', '#3a5a1a'), troop(R, 4, 196, 140, 6, SIL),
    ...[20, 70, 130, 180].map((x) => stroke(`M${x} 140V126`, 0.6, SIL) + path(`M${x} 126h5l-1.5 2 1.5 2h-5Z`, '#f8f0d0')).join(''),
    sparkles(R, 10, 0, 10, 200, 100, '#fffbe0', 1.8),
  ]);
}

/** WG sorcery 7+: a colossal golden world-tree blooming across the whole sky over a valley, its light falling on a vast army of knights, stags and beasts marching beneath toward a white castle. */
export function swg7() {
  const R = rng(95207);
  let crown = '';
  for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12) * Math.PI; crown += blobPath(100 + Math.cos(a) * 90, 38 + Math.sin(a) * 30, 18 + (i % 3) * 5); }
  crown += blobPath(100, 30, 34) + blobPath(60, 40, 24) + blobPath(140, 40, 24);
  const trunk = 'M76 102Q88 96 90 74Q90 62 84 56L52 44L86 50L80 34L94 46L100 26L106 46L120 34L114 50L148 44L116 56Q110 62 110 74Q112 96 124 102Z';
  return svg(defsWG(), [
    rect('url(#sky)'), pool('w', 100, 40, 110, '#fff8d0', 0.7),
    path(trunk, '#f8ecc0', `stroke="#a88a40" stroke-width="1.2"`), path(crown, '#f0f4b0', 'filter="url(#glow)" opacity=".8"'), path(crown, '#7a9a40', 'transform="translate(0 5)"'), path(crown, '#b8d070'), path(crown, '#eef4c0', 'opacity=".45" transform="translate(2 -5) scale(.98)"'),
    ...Array.from({ length: 30 }, () => circ(between(R, 14, 186), between(R, 6, 62), between(R, 1, 2.2), R() < 0.5 ? '#ffffff' : '#fff0f8')).join(''),
    rays(100, 40, 60, 140, 30, '#fff8d0', 1, 0.3),
    ridge(R, 98, 4, 5, '#7a9a5a'), path('M150 98V82h4v-4h4v4h4V72l4 -6 4 6v10h4v-6h4v22Z', '#f8f4e8', `stroke="#8a8a7a" stroke-width=".6"`),
    path(taper([[84, 102, 6], [64, 106, 3], [44, 104, 1]]) + taper([[116, 102, 6], [138, 106, 3], [156, 103, 1]]), '#f8ecc0'),
    ground(104, '#6a8a2a'),
    troop(R, 6, 140, 112, 6, SIL), troop(R, 20, 180, 122, 7, SIL),
    g('filter="url(#rim)"', [deerS(22, 136, 0.8, 1, true), deerS(56, 134, 0.7, 1, true), bearS(96, 120, 0.7, 1), deerS(136, 136, 0.75, 1, true)]), knightHorse(174, 124, 0.7, 'kh2'),
    ...[40, 90, 130, 170].map((x) => stroke(`M${x} 112V96`, 0.6, SIL) + path(`M${x} 96h6l-2 2.4 2 2.4h-6Z`, '#f8f0d0')).join(''),
    sparkles(R, 14, 0, 0, 200, 100, '#ffffff', 2),
  ]);
}
