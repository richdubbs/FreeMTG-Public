// Enchantments, part 4: two-color black-green, black-red and red-green. Enchantments are lasting magic: auras, wards, blessings, curses, sigils, bonds.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, solid, blobPath } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, glyph, zap, bolt, beam, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsBG = () => base([[0, '#08040e'], [0.5, '#2e1440'], [1, '#3e5a20']], '#c8ffa0');
const defsBR = () => base([[0, '#0a0410'], [0.5, '#3a0c2a'], [1, '#b8381a']], '#ffb0a0');
const defsRG = () => base([[0, '#0e2a14'], [0.5, '#5a5a1e'], [1, '#f08a2a']], '#ffe0a0');
const defsRGs = () => base([[0, '#1a0e08'], [0.5, '#6a3a14'], [1, '#c8b04a']], '#f0ffc0');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1, build = 0.95) => { const b = biped({ x, ground: gy, h, build, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const skull = (x, y, s, bone = '#d8ccb0', glow = '#8aff5a') => path(skullD(x, y, s), bone, `stroke="${SIL}" stroke-width=".8"`) + sockets(x, y, s, SIL) + circ(x - 2.4 * s, y + 0.6 * s, 0.6 * s, glow) + circ(x + 2.4 * s, y + 0.6 * s, 0.6 * s, glow) + stroke(`M${r1(x - 3 * s)} ${r1(y + 3.4 * s)}v${r1(1.4 * s)}M${r1(x - s)} ${r1(y + 3.4 * s)}v${r1(1.6 * s)}M${r1(x + s)} ${r1(y + 3.4 * s)}v${r1(1.6 * s)}M${r1(x + 3 * s)} ${r1(y + 3.4 * s)}v${r1(1.4 * s)}`, 0.5 * s, SIL);
const capD = (x, top, w) => `M${r1(x - w / 2)} ${r1(top)}Q${r1(x - w * 0.48)} ${r1(top - w * 0.5)} ${r1(x)} ${r1(top - w * 0.52)}Q${r1(x + w * 0.48)} ${r1(top - w * 0.5)} ${r1(x + w / 2)} ${r1(top)}Q${r1(x)} ${r1(top - w * 0.1)} ${r1(x - w / 2)} ${r1(top)}Z`;
const stemD = (x, gy, h, w, lean = 0) => taper([[x, gy, w * 0.24], [x + lean * 0.5, gy - h * 0.5, w * 0.16], [x + lean, gy - h, w * 0.14]]);
const capGlow = (x, top, w, col, spot = '#f4ffe0') => path(capD(x, top, w), col, 'filter="url(#glow)" opacity=".7"') + path(capD(x, top, w), col, `stroke="${SIL}" stroke-width=".6"`) + circ(x - w * 0.18, top - w * 0.3, w * 0.05, spot) + circ(x + w * 0.12, top - w * 0.36, w * 0.04, spot) + circ(x + w * 0.3, top - w * 0.18, w * 0.035, spot);
const deadTree = (x, gy, h, fill, dir = 1) => path(taper([[x, gy, h * 0.1], [x + dir * h * 0.05, gy - h * 0.6, h * 0.06], [x - dir * h * 0.05, gy - h, h * 0.02]]) + taper([[x + dir * h * 0.04, gy - h * 0.5, h * 0.04], [x + dir * h * 0.25, gy - h * 0.7, h * 0.025], [x + dir * h * 0.35, gy - h * 0.72, h * 0.012]]) + taper([[x, gy - h * 0.7, h * 0.03], [x - dir * h * 0.2, gy - h * 0.86, h * 0.018], [x - dir * h * 0.24, gy - h * 0.95, h * 0.01]]), fill);
const tomb = (x, gy, w, h, a = 0, fill = SIL) => path(`M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`, fill, `transform="rotate(${a} ${x} ${gy})"`);
const wolfP = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
const bearS = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [16, 12, 5], [18, 16, 4]]) + taper([[2, 6, 7], [0, 12, 5], [-2, 16, 4]]) + taper([[-14, 4, 8], [-18, 12, 5.4], [-20, 16, 4]]) + taper([[-6, 6, 8], [-6, 12, 5.4], [-4, 16, 4]]), SIL)}</g>`;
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
const boarS = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-24, 2], [-24, -8], [-14, -16], [0, -18], [12, -16], [20, -10], [20, 2], [-16, 6]]) + 'M16 -12L28 -10L36 -6L38 0L30 2L18 2Z' + 'M18 -14l-2 -6 5 3Z' + 'M-16 -14l2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -6 3 5 2 -5 3 5Z' + taper([[14, 2, 4.4], [14, 10, 3.2], [16, 16, 2.4]]) + taper([[8, 3, 4.4], [6, 10, 3.2], [6, 16, 2.4]]) + taper([[-14, 2, 5], [-18, 10, 3.4], [-20, 16, 2.4]]) + taper([[-8, 4, 5], [-8, 10, 3.4], [-8, 16, 2.4]]) + taper([[-22, -2, 1.6], [-28, 0, 1]]), SIL)}<path d="M30 0q8 -2 6 -12q4 10 -4 14Z" fill="#f0e8d0" stroke="${SIL}" stroke-width=".4"/><circle cx="36" cy="-2" r=".9" fill="#3a2a1a"/></g>`;
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const house = (x, gy, w, h) => `M${r1(x)} ${r1(gy)}V${r1(gy - h)}L${r1(x + w / 2)} ${r1(gy - h - w * 0.5)}L${r1(x + w)} ${r1(gy - h)}V${r1(gy)}Z`;
const bat = (x, y, s) => `M${r1(x)} ${r1(y)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0q${r1(2 * s)} 0 ${r1(3 * s)} ${r1(2 * s)}q${r1(2 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(3 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(1 * s)} ${r1(-2 * s)} ${r1(3 * s)} ${r1(-2 * s)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0Z`;
/** A lit glow-and-core stroke. */
const glowLine = (d, w, glowC, core) => stroke(d, w * 3, glowC, 'opacity=".55" filter="url(#glow)"') + stroke(d, w, core);
/** A rune ring laid flat in perspective, with a soft glow under it. */
const flatRing = (cx, cy, r, sq, glowC, core, n = 8) => `<g transform="translate(${cx} ${cy}) scale(1 ${sq})"><g filter="url(#glow)" opacity=".9">${glyph(0, 0, r, glowC, n)}</g>${glyph(0, 0, r, core, n)}</g>`;
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
const leaves = (R, n, x0, y0, x1, y1, s) => Array.from({ length: n }, () => leaf(between(R, x0, x1), between(R, y0, y1), between(R, s * 0.6, s), between(R, 0, Math.PI * 2))).join('');
/** A vine drawn as a wavy line through points, with leaves along it. */
const vine = (R, pts, col, w = 1.2, leafC = '#6ad83a', n = 6) => { const d = 'M' + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L'); let lv = ''; for (let i = 0; i < n; i++) { const k = Math.min(pts.length - 2, Math.floor((i / n) * (pts.length - 1))), t = R(); const [ax, ay] = pts[k], [bx, by] = pts[k + 1]; lv += leaf(ax + (bx - ax) * t, ay + (by - ay) * t, between(R, 2.6, 4), between(R, 0, Math.PI * 2)); } return stroke(d, w, col, 'stroke-linejoin="round"') + path(lv, leafC); };
/** A small winged imp, feet at (x, gy). */
const impOf = (x, gy, h, arms) => { const b = biped({ x, ground: gy, h, build: 0.9, stance: 1.3, ...arms }); const u = b.unit; const wl = membraneWing(b.head[0] - u * 0.5, b.shoulderY + u * 0.3, h * 0.7, h * 0.34, -1), wr = membraneWing(b.head[0] + u * 0.5, b.shoulderY + u * 0.3, h * 0.7, h * 0.34, 1); return { b, svg: path(wl.skin + wr.skin, SIL) + fig(b) + path(horns(b, 1.0), SIL) + path(taper([[x, b.hipY, u * 0.35], [x + u * 1.6, b.hipY + u * 1.4, u * 0.25], [x + u * 2.6, b.hipY + u * 0.6, u * 0.15]]) + `M${r1(x + u * 2.6)} ${r1(b.hipY + u * 0.2)}l${r1(u * 0.6)} ${r1(u * 0.2)}l${r1(-u * 0.4)} ${r1(u * 0.6)}Z`, SIL) }; };

/* ------------------------------------------------------------------ black-green */

/** BG enchantment 1: a small fairy ring of glowing green and violet toadstools circling a mossy skull on the dark forest floor, a green shoot sprouting from its crown. */
export function ebg1() {
  const R = rng(97101);
  const ring = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + 0.3; return [100 + Math.cos(a) * 44, 112 + Math.sin(a) * 9, i]; }).sort((p, q) => p[1] - q[1]);
  return svg(defsBG(), [
    rect('url(#sky)'), moon(156, 26, 8, '#e8d8ff', 2.4), pool('v', 100, 70, 80, '#7a3aa8', 0.45),
    deadTree(20, 112, 84, '#1c1026', 1), deadTree(184, 112, 76, '#1c1026', -1), deadTree(46, 112, 44, '#24142e', -1),
    ground(108, '#1a1812'), path('M-6 116Q100 104 206 116V146H-6Z', '#141810'),
    pool('m', 100, 108, 52, '#8aff5a', 0.35),
    flatRing(100, 112, 44, 0.2, '#a86aff', '#e0c8ff', 10),
    g('filter="url(#rim)"', [path(ring.map(([x, y, i]) => stemD(x, y, 8 + (i % 3) * 3, 9 + (i % 3) * 3, 0)).join('') + stemD(100, 98, 14, 5, 1), SIL)]),
    ...ring.map(([x, y, i]) => capGlow(x, y - 8 - (i % 3) * 3, 9 + (i % 3) * 3, i % 2 ? '#b88aff' : '#9aff6a')).join(''),
    skull(100, 108, 1.8),
    stroke('M90 110q5 -3 8 -2M104 106q5 1 6 5', 1.4, '#5ab83a'),
    path(leaf(101, 84, 8, -2.3) + leaf(101, 88, 7, -0.7) + leaf(100, 92, 5, -2.6), '#7aea4a', `stroke="${SIL}" stroke-width=".4"`),
    specks(R, 30, 50, 30, 150, 110, '#c8ff9a', 0.3, 1.1), specks(R, 14, 50, 40, 150, 110, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BG enchantment 2: a grave-tender kneeling on one knee at a fresh grave, both hands pressing a glowing green seedling down into the mound beneath a violet-lit headstone. */
export function ebg2() {
  const R = rng(97102);
  const gy = 118;
  const b0 = biped({ x: 52, ground: 120, h: 62, build: 1.0, stance: 0.5, armL: [-1.3, 0.8, -2.5, 1.7], armR: [1.4, 0.8, 2.8, 1.7] });
  const u = b0.unit, dy = gy - u * 2.1 - b0.hipY;
  const hipY = b0.hipY + dy, x = b0.head[0], w = u * 0.62;
  const tilt = 22, ca = Math.cos((tilt * Math.PI) / 180), sa = Math.sin((tilt * Math.PI) / 180);
  const rot = ([px, py]) => { const ex = px - x, ey = py + dy - hipY; return [x + ex * ca - ey * sa, hipY + ex * sa + ey * ca]; };
  const [lx, ly] = rot(b0.hands.L), [rx, ry] = rot(b0.hands.R);
  const mx = (lx + rx) / 2, my = Math.min(Math.max(ly, ry) + 1.5, gy - 7);
  const legs = taper([[x - u * 0.1, hipY, w * 1.3], [x + u * 0.5, gy - u * 0.35, w * 1.05], [x - u * 1.6, gy - u * 0.3, w * 0.85], [x - u * 2.2, gy - u * 0.25, w * 0.7]]) + taper([[x - u * 2.3, gy - u * 0.5, w * 0.6], [x - u * 2.7, gy - u * 0.1, w * 0.5]]) +
    taper([[x + u * 0.2, hipY, w * 1.3], [x + u * 1.7, hipY - u * 0.15, w * 1.05], [x + u * 1.8, gy - u * 0.3, w * 0.85]]) + `M${r1(x + u * 1.4)} ${r1(gy)}v${r1(-u * 0.5)}q${r1(u * 0.5)} ${r1(-u * 0.2)} ${r1(u * 1.1)} ${r1(u * 0.2)}v${r1(u * 0.3)}Z`;
  const id = 'kneelbg2';
  return svg(defsBG(), [
    rect('url(#sky)'), moon(40, 24, 9, '#e8d8ff', 2.4), path(cloud(150, 26, 28), '#3a1a4a', 'opacity=".6" filter="url(#smoke)"'),
    deadTree(186, 118, 80, '#1a0e22', -1), tomb(24, 118, 10, 18, -6, '#241a2c'),
    ground(gy, '#1c1812'),
    pool('t', 158, 84, 26, '#a86aff', 0.55),
    pool('s', mx, my - 8, 26, '#8aff5a', 0.75),
    path(`M${r1(mx - 16)} ${gy + 1}Q${r1(mx - 8)} ${r1(my - 1)} ${r1(mx)} ${r1(my)}Q${r1(mx + 22)} ${r1(my - 1)} ${r1(mx + 40)} ${gy + 1}Z`, '#2e2618', `stroke="#6a8a3a" stroke-width=".6"`),
    g('filter="url(#rim)"', [`<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(hipY + u * 0.3 + 10)}"/></clipPath><g transform="rotate(${tilt} ${r1(x)} ${r1(hipY)})"><g clip-path="url(#${id})"><g transform="translate(0 ${r1(dy)})">${fig(b0)}${path(cowl(b0, 1), SIL)}</g></g></g>`, path(legs, SIL), tomb(158, 118, 18, 34, 3)]),
    g('filter="url(#rim)"', [solid(taper([[lx + 1, ly - 2, u * 0.4], [lx + 2, ly + 1, u * 0.35]]) + taper([[rx - 1, ry - 2, u * 0.4], [rx - 2, ry + 1, u * 0.35]]))]),
    `<g filter="url(#glow)" opacity=".8">${glyph(158, 92, 5, '#c86aff', 6)}</g>`, glyph(158, 92, 5, '#f0d8ff', 6),
    glowLine(`M${r1(mx)} ${r1(my + 1)}q-1 -8 1 -16`, 1.1, '#8aff5a', '#c8ff9a'),
    path(leaf(mx + 1, my - 13, 8, -2.4) + leaf(mx + 1, my - 15, 8, -0.6) + leaf(mx, my - 7, 6, -2.8) + leaf(mx, my - 9, 6, -0.3), '#9af06a', `stroke="${SIL}" stroke-width=".4"`),
    stroke(`M${r1(mx - 6)} ${r1(my + 1)}q-6 4 -14 3M${r1(mx + 6)} ${r1(my + 1)}q8 4 16 3`, 0.8, '#8aff5a', 'opacity=".7"'),
    ...[[mx - 22, 116], [mx + 24, 116], [mx + 32, 117]].map(([x2, y2], i) => stroke(`M${r1(x2)} ${y2}q${i % 2 ? 2 : -2} -4 ${i % 2 ? -1 : 1} -7`, 1, '#5ab83a')).join(''),
    specks(R, 26, 90, 60, 170, 118, '#c8ff9a', 0.3, 1.1), specks(R, 12, 110, 60, 170, 110, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}


/** BG enchantment 3: an old graveyard swallowed by the forest, tilted headstones bound in leafy vines and glowing fungus, a green rune burning on the tallest stone as violet mist curls between the graves. */
export function ebg3() {
  const R = rng(97103);
  const stones = [[28, 120, 14, 24, -8], [60, 118, 12, 20, 6], [100, 120, 22, 44, 0], [142, 118, 13, 22, -5], [174, 120, 15, 26, 9]];
  return svg(defsBG(), [
    rect('url(#sky)'), moon(160, 22, 7, '#e0f0c8', 2.4), pool('back', 100, 70, 90, '#6a2a8a', 0.5),
    g('', [oak(R, 20, 104, 40, '#1a2a18'), oak(R, 180, 104, 44, '#1a2a18'), oak(R, 140, 100, 30, '#22341c')]),
    ground(116, '#18160f'),
    path(cloud(40, 112, 30) + cloud(110, 114, 34) + cloud(170, 112, 28), '#9a6ac8', 'opacity=".45" filter="url(#smoke)"'),
    pool('r', 100, 90, 34, '#8aff5a', 0.55),
    g('filter="url(#rim)"', stones.map(([x, gy, w, h, a]) => tomb(x, gy, w, h, a))),
    glowLine('M100 80V100M94 86l6 -6 6 6M94 94h12', 1.2, '#6aff3a', '#e0ffc0'),
    vine(R, [[16, 120], [22, 108], [30, 100], [36, 98]], '#2a6a1a', 1.2), vine(R, [[52, 120], [58, 108], [66, 102]], '#2a6a1a', 1.1),
    vine(R, [[86, 122], [90, 104], [94, 84], [100, 76], [108, 80], [112, 98], [114, 120]], '#2a6a1a', 1.4, '#6ad83a', 12),
    vine(R, [[136, 120], [140, 104], [148, 98]], '#2a6a1a', 1.1), vine(R, [[166, 120], [172, 104], [182, 96], [186, 104]], '#2a6a1a', 1.2),
    capGlow(40, 120, 8, '#9aff6a'), capGlow(74, 120, 7, '#b88aff'), capGlow(124, 121, 9, '#9aff6a'), capGlow(156, 120, 7, '#b88aff'), capGlow(190, 121, 8, '#9aff6a'),
    path('M-6 124Q100 118 206 124V146H-6Z', '#121410'),
    specks(R, 40, 0, 40, 200, 120, '#c8ff9a', 0.4, 1.2), specks(R, 16, 0, 40, 200, 110, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BG enchantment 4: the huge ribcage and horned skull of a long-dead beast lying in a swamp, a young green tree growing up through its ribs and glowing fungus sprouting along the bones. */
export function ebg4() {
  const R = rng(97104);
  const sy = (x) => 70 + ((x - 112) / 62) ** 2 * 24;
  const ribs = [74, 88, 102, 116, 130, 144].map((x, i) => { const y = sy(x), h = 118 - y; return taper([[x, y, 3.2], [x + 9, y + h * 0.25, 2.6], [x + 10, y + h * 0.6, 2], [x + 5, 116, 1.4]]); }).join('');
  const spine = taper([[50, 94, 5], [74, sy(74), 4.4], [112, 70, 4], [144, sy(144), 3.4], [168, 96, 2.4], [186, 112, 1.4]]);
  const tree = taper([[110, 118, 5], [111, 96, 3.6], [109, 74, 2.6], [112, 50, 1.6]]) + taper([[110, 84, 2.2], [96, 66, 1.4], [88, 54, 0.8]]) + taper([[111, 76, 2], [126, 60, 1.3], [134, 50, 0.7]]) + taper([[111, 62, 1.4], [102, 48, 0.8]]);
  const head = smooth([[18, 112], [16, 100], [24, 90], [40, 86], [52, 92], [54, 104], [44, 110], [30, 116]]) + 'M24 92Q12 80 16 66Q20 80 30 88Z' + 'M44 88Q46 74 58 68Q52 80 50 90Z';
  return svg(defsBG(), [
    rect('url(#sky)'), moon(170, 24, 9, '#e8d8ff', 3), pool('v', 110, 60, 80, '#8a3aa8', 0.5),
    ridge(R, 104, 3, 7, '#1e1428'), ground(112, '#1a1a10'),
    pool('life', 112, 92, 44, '#8aff5a', 0.6),
    g('filter="url(#rim)"', [solid(tree), path(spine + ribs + head + taper([[40, 108, 4], [62, 116, 3], [78, 114, 2]]), SIL)]),
    path('M28 100a3.4 3.4 0 1 0 .01 0Z', '#8aff5a'), circ(28, 100, 5, '#8aff5a', 'opacity=".5" filter="url(#glow)"'),
    capGlow(80, 80, 7, '#9aff6a'), capGlow(128, 74, 8, '#b88aff'), capGlow(156, 88, 6, '#9aff6a'), capGlow(48, 92, 6, '#b88aff'),
    path(leaves(R, 46, 82, 36, 142, 66, 5.4), '#7aea4a', `stroke="${SIL}" stroke-width=".3"`),
    path('M-6 118Q60 112 100 120Q150 126 206 116V146H-6Z', '#1a2a14'), stroke('M0 124q50 -4 100 2q50 4 100 -2', 0.8, '#7ac84a', 'opacity=".6"'),
    specks(R, 34, 40, 30, 190, 118, '#c8ff9a', 0.3, 1.1), specks(R, 14, 0, 10, 200, 80, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** BG enchantment 5: a hulking undead bear draped in moss and glowing fungus rising inside a violet grave-sigil, green fire in its eyes, as roots crawl over the graves around it. */
export function ebg5() {
  const R = rng(97105);
  const moss = [[-18, 6], [-12, 7], [-4, 7], [6, 6], [14, 1], [24, -5], [30, -5]].map(([px, py]) => `M${r1(100 + px * 1.6)} ${r1(102 + py * 1.6)}q${r1(between(R, -2, 2))} 4 ${r1(between(R, -1, 1))} ${r1(between(R, 5, 9))}`).join('');
  return svg(defsBG(), [
    rect('url(#sky)'), moon(40, 24, 10, '#e8d8ff', 3), pool('sig', 100, 96, 80, '#9a4aff', 0.55),
    deadTree(18, 120, 70, '#1c1026', 1), deadTree(186, 120, 66, '#1c1026', -1),
    ground(118, '#18140f'),
    flatRing(100, 122, 70, 0.17, '#c86aff', '#f0d8ff', 12),
    pool('g', 104, 92, 40, '#8aff5a', 0.4),
    g('filter="url(#rim)"', [bearS(100, 102, 1.6, 1), tomb(30, 124, 12, 20, -10), tomb(170, 124, 12, 22, 8)]),
    eye(100 + 27 * 1.6, 102 - 14 * 1.6, 1.4, '#8aff3a', -1), circ(100 + 27 * 1.6, 102 - 14 * 1.6, 4, '#8aff3a', 'opacity=".5" filter="url(#glow)"'),
    stroke(moss, 1.6, '#5ab83a', 'opacity=".95"'),
    capGlow(82, 75, 7, '#9aff6a'), capGlow(112, 74, 6, '#b88aff'), capGlow(96, 73, 5, '#9aff6a'),
    stroke('M88 86q-4 4 -2 9M80 88q-3 4 -1 8M96 86q-3 4 -1 8', 0.9, '#e0d4b8', 'opacity=".8"'),
    vine(R, [[4, 132], [20, 128], [36, 132], [54, 126]], '#2a6a1a', 1.4), vine(R, [[146, 128], [166, 132], [184, 126], [200, 130]], '#2a6a1a', 1.4),
    specks(R, 40, 20, 20, 180, 124, '#c8ff9a', 0.3, 1.1), specks(R, 18, 20, 40, 180, 124, '#e0b0ff', 0.3, 1, 0.7),
  ]);
}

/** BG enchantment 6: a colossal rotting toadstool erupting over a forest valley, a huge billowing violet-green spore cloud pouring down from its cap onto the woods as the trees below turn into fungus. */
export function ebg6() {
  const R = rng(97106);
  const cap = 'M30 62Q34 22 98 16Q162 22 168 62Q160 58 152 64Q144 58 136 66Q126 60 116 66Q106 60 96 66Q86 60 76 66Q66 60 56 66Q46 58 38 64Q34 60 30 62Z';
  const drips = [44, 60, 78, 100, 120, 140, 156].map((x, i) => taper([[x, 64, 2.4], [x + between(R, -1, 1), 64 + 5 + (i % 3) * 3, 1.2]])).join('');
  const fungTree = (x, gy, h, col) => { const trunk = taper([[x, gy, h * 0.12], [x + between(R, -1, 1), gy - h * 0.7, h * 0.07]]); return path(trunk, SIL) + capGlow(x, gy - h * 0.68, h * 0.75, col); };
  return svg(defsBG(), [
    rect('url(#sky)'), pool('v', 100, 30, 110, '#9a3ac8', 0.6),
    path(cloud(30, 30, 44) + cloud(98, 10, 56) + cloud(170, 30, 44), '#7a4aa0', 'opacity=".7" filter="url(#smoke)"'),
    path(cloud(60, 14, 30) + cloud(140, 14, 30), '#8ac85a', 'opacity=".5" filter="url(#smoke)"'),
    stroke(Array.from({ length: 18 }, (_, i) => { const a = Math.PI + (i / 17) * Math.PI; return `M${r1(98 + Math.cos(a) * 30)} ${r1(30 + Math.sin(a) * 14)}L${r1(98 + Math.cos(a) * 70)} ${r1(30 + Math.sin(a) * 34)}`; }).join(''), 0.8, '#c8ff8a', 'opacity=".5"'),
    ridge(R, 104, 4, 6, '#1e1428'),
    pool('cap', 98, 46, 80, '#7aff4a', 0.4),
    g('filter="url(#rim)"', [path(taper([[98, 126, 30], [94, 96, 24], [99, 72, 20], [98, 60, 22]]) + taper([[86, 124, 8], [74, 128, 4]]) + taper([[110, 124, 8], [124, 128, 4]]), SIL), path(cap + drips, '#1e2a12')]),
    path(cap, '#3a4a1c', 'opacity=".7"'), stroke('M40 52Q98 36 160 52M56 34q8 10 4 22M140 34q-8 10 -4 22M98 20q-4 14 2 26', 1, '#1a0e22', 'opacity=".8"'),
    ...[[62, 40, 4], [84, 30, 5], [112, 28, 4.4], [136, 40, 4], [98, 46, 3.4], [50, 54, 3], [148, 54, 3], [74, 50, 2.4], [124, 50, 2.6]].map(([x, y, r]) => path(blobPath(x, y, r), '#4a1466', `stroke="#9a6ac8" stroke-width=".4"`)).join(''),
    ...[[30, 76, 30], [60, 86, 34], [140, 86, 34], [170, 76, 30], [14, 98, 28], [186, 98, 28]].map(([x, y, s], i) => path(cloud(x, y, s), i % 2 ? '#9a6ac8' : '#8ac85a', 'opacity=".55" filter="url(#smoke)"')).join(''),
    ...[[30, 66, 10, 104], [60, 66, 46, 108], [138, 66, 152, 108], [166, 66, 190, 104]].map(([x0, y0, x1, y1]) => beam(x0, y0, x1, y1, 6, 22, '#b88aff', 0.25)).join(''),
    Array.from({ length: 90 }, () => circ(between(R, 6, 194), between(R, 64, 118), between(R, 0.4, 1.4), R() > 0.5 ? '#c8ff8a' : '#d8a8ff', 'opacity=".85"')).join(''),
    ground(116, '#16140e'),
    g('', Array.from({ length: 6 }, (_, i) => pine(70 + i * 12, 118, between(R, 12, 18), '#152214'))),
    fungTree(14, 124, 26, '#9aff6a'), fungTree(34, 122, 20, '#b88aff'), fungTree(52, 126, 16, '#9aff6a'), fungTree(150, 126, 18, '#b88aff'), fungTree(170, 122, 22, '#9aff6a'), fungTree(190, 124, 26, '#b88aff'),
    path(house(124, 124, 8, 6) + house(134, 124, 7, 5), SIL, 'stroke="#c8ff9a" stroke-width=".3"'), path('M127 120h2v2h-2Z', '#ffd890', 'opacity=".8"'),
    path('M-6 130Q100 124 206 130V146H-6Z', '#101208'),
    capGlow(70, 134, 10, '#9aff6a'), capGlow(130, 135, 9, '#b88aff'),
  ]);
}


/* ------------------------------------------------------------------ black-red */

/** BR enchantment 1: a short ritual dagger with a crescent-curved blade driven point-down into a stone altar, thin drips of blood running down the blade and pooling into a bright glowing rune carved in the stone. */
export function ebr1() {
  const R = rng(97201);
  const knife = 'M94 66C90 80 93 94 101 103C99 90 103 78 107 66Z';
  const hilt = 'M98 44h5v18h-5ZM87.5 62h26a2 2 0 0 1 0 4h-26a2 2 0 0 1 0 -4Z';
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 100, 56, 70, '#7a2a8a', 0.5), ridge(R, 106, 3, 6, '#1e0812'), ground(116, '#120608'),
    pool('rune', 100, 110, 46, '#ff3a2a', 0.85),
    g('filter="url(#rim)"', [path('M56 128V104h88v24ZM50 106h100v-6H50Z', SIL), path(knife + hilt, SIL), circ(100.5, 41, 3.6, SIL)]),
    stroke('M98.5 48h4M98.5 52h4M98.5 56h4M98.5 60h4', 0.5, '#7a4a5a'), circ(100.5, 41, 1.6, '#c83aff'),
    stroke('M94.6 68C91.6 80 94 93 100.4 101', 2.2, '#ffb0a0', 'opacity=".5" filter="url(#glow)"'), stroke('M94.6 68C91.6 80 94 93 100.4 101', 0.7, '#fff0e8'),
    stroke('M99 68V93M102.6 68V83M96.4 70V78', 0.7, '#e0142a'), circ(99, 93.6, 0.9, '#e0142a'), circ(102.6, 83.6, 0.8, '#e0142a'), circ(96.4, 78.6, 0.7, '#e0142a'),
    `<ellipse cx="101" cy="100.8" rx="9" ry="1.4" fill="#d0142a"/>`, stroke('M95 101V106M100.5 101V104.5M106 101V105', 0.7, '#d0142a'),
    `<g filter="url(#glow)">${stroke('M70 112h60M80 106v12M120 106v12M100.5 104.5v13.5M86 110l6 4 -6 4M114 110l-6 4 6 4', 2.8, '#ff2a1a')}</g>`,
    stroke('M70 112h60M80 106v12M120 106v12M100.5 104.5v13.5M86 110l6 4 -6 4M114 110l-6 4 6 4', 1.2, '#fff0c0'),
    ...[[64, 100], [136, 100]].map(([x, y]) => path(`M${x - 2} ${y}v-12h4v12Z`, SIL) + path(flames(R, 1, x, x, y - 12, 6, 8, 3, 3), 'url(#fire)') + `<circle cx="${x}" cy="${y - 16}" r="5" fill="#c86aff" opacity=".35" filter="url(#glow)"/>`).join(''),
    specks(R, 26, 40, 20, 160, 110, '#ff9a6a', 0.3, 1), specks(R, 12, 40, 20, 160, 100, '#d8a0ff', 0.3, 0.9, 0.7),
  ]);
}


/** BR enchantment 2: a cowled cultist kneeling with raised hands before a burning altar crowned by a horned skull, violet smoke and red fire curling up together. */
export function ebr2() {
  const R = rng(97202);
  const k = kneelR(52, 122, 54, 1, { armL: [-0.7, -0.4, -1.5, -1.3], armR: [0.9, -0.5, 1.7, -1.4] });
  const sk = 'M124 76a10 9 0 1 1 20 0v6l-4 4h-12l-4 -4ZM126 70Q110 64 108 50Q118 60 128 64ZM142 70Q158 64 160 50Q150 60 140 64Z';
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 134, 50, 64, '#8a2a9a', 0.55),
    path(cloud(120, 40, 26) + cloud(150, 26, 22), '#6a2a7a', 'opacity=".55" filter="url(#smoke)"'),
    ridge(R, 108, 3, 6, '#1e0812'), ground(122, '#120608'),
    pool('f', 134, 86, 44, '#ff5a1a', 0.7),
    path(flames(R, 12, 112, 156, 92, 14, 34, 5, 9), 'url(#fire)', 'opacity=".9"'),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, 1), SIL), path('M112 122V96h44v26ZM108 98h52v-5h-52Z', SIL), path(sk, SIL)]),
    sockets(134, 76, 1.5, '#ff4a1a'), circ(130.4, 76.6, 2.6, '#ff4a1a', 'opacity=".5" filter="url(#glow)"'), circ(137.6, 76.6, 2.6, '#ff4a1a', 'opacity=".5" filter="url(#glow)"'),
    glowLine('M120 108l6 -6 6 6 6 -6 6 6 6 -6', 0.8, '#c86aff', '#f0c8ff'),
    stroke(`M${r1(k.b.hands.R[0] + 2)} ${r1(k.b.hands.R[1] - 2)}Q100 66 118 74`, 0.7, '#e0a0ff', 'opacity=".7" stroke-dasharray="2 2"'),
    specks(R, 30, 60, 10, 190, 110, '#ffb070', 0.3, 1.1), specks(R, 14, 60, 10, 190, 90, '#d8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BR enchantment 3: a snarling winged imp bound inside a burning red summoning circle, violet chains running from its wrists to iron stakes in the ground. */
export function ebr3() {
  const R = rng(97203);
  const imp = impOf(100, 118, 44, { armL: [0.9, -0.2, 1.6, -1.0], armR: [0.9, -0.2, 1.6, -1.0] });
  const [lx, ly] = imp.b.hands.L, [rx, ry] = imp.b.hands.R;
  const link = (x0, y0, x1, y1) => { const n = 7; let s = ''; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 5; s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="2" ry="1.2" transform="rotate(${i % 2 ? 60 : -30} ${r1(x)} ${r1(y)})" fill="none" stroke="#f0c8ff" stroke-width=".7"/>`; } return `<path d="M${r1(x0)} ${r1(y0)}Q${r1((x0 + x1) / 2)} ${r1((y0 + y1) / 2 + 5)} ${x1} ${y1}" stroke="#b84aff" stroke-width="2.6" fill="none" opacity=".55" filter="url(#glow)"/>` + s; };
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 100, 50, 80, '#6a1a7a', 0.5), ridge(R, 104, 3, 6, '#1e0812'), ground(116, '#120608'),
    pool('c', 100, 112, 60, '#ff4a1a', 0.6),
    path(flames(R, 24, 44, 156, 122, 4, 14, 3, 5), 'url(#fire)', 'opacity=".9"'),
    flatRing(100, 120, 56, 0.2, '#ff3a1a', '#ffc080', 10),
    g('filter="url(#rim)"', [imp.svg, path('M28 122l3 -18h4l3 18ZM162 122l3 -18h4l3 18Z', SIL)]),
    eye(imp.b.head[0] - 1.6, imp.b.head[1], 0.9, '#ffd040'), eye(imp.b.head[0] + 1.6, imp.b.head[1], 0.9, '#ffd040', -1),
    link(lx, ly, 33, 104), link(rx, ry, 167, 104),
    specks(R, 30, 20, 20, 180, 118, '#ffb070', 0.3, 1.1), specks(R, 16, 20, 10, 180, 90, '#d8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BR enchantment 4: a raging warrior swinging a great axe, a towering violet shadow-demon looming behind him with its claws on his shoulders, blood-red fire swirling at his feet. */
export function ebr4() {
  const R = rng(97204);
  const w = biped({ x: 96, ground: 126, h: 62, build: 1.25, stance: 1.3, armL: [-0.5, 0.9, -0.9, 1.7], armR: [0.6, -1.0, 0.3, -2.3] });
  const d = biped({ x: 100, ground: 156, h: 136, build: 1.4, stance: 1.0, armL: [1.0, 0.9, 0.5, 2.0], armR: [1.0, 0.9, 0.5, 2.0] });
  const wl = membraneWing(d.head[0] - 16, d.shoulderY + 6, 78, 26, -1), wr = membraneWing(d.head[0] + 16, d.shoulderY + 6, 78, 26, 1);
  const [ax, ay] = w.hands.R;
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 100, 50, 90, '#8a2aa8', 0.6),
    `<g opacity=".9" filter="url(#glow)"><g fill="#b04aff">${d.far}${d.near}</g>${path(wl.skin + wr.skin + horns(d, 1.4), '#b04aff')}</g>`,
    `<g opacity=".92"><g fill="#2a0a3a">${d.far}${d.near}</g>${path(wl.skin + wr.skin + horns(d, 1.4), '#2a0a3a')}</g>`,
    eye(d.head[0] - 5, d.head[1], 2.6, '#ff3a1a'), eye(d.head[0] + 5, d.head[1], 2.6, '#ff3a1a', -1),
    ridge(R, 112, 3, 6, '#1e0812'), ground(126, '#120608'),
    pool('rage', 96, 110, 40, '#ff3a1a', 0.7),
    path(flames(R, 16, 66, 126, 130, 8, 24, 4, 8), 'url(#fire)', 'opacity=".9"'),
    g('filter="url(#rim)"', [fig(w), solid(taper([[ax, ay + 10, 1.8], [ax, ay - 22, 1.4]])), path(`M${r1(ax + 1)} ${r1(ay - 20)}Q${r1(ax + 12)} ${r1(ay - 26)} ${r1(ax + 14)} ${r1(ay - 16)}Q${r1(ax + 12)} ${r1(ay - 6)} ${r1(ax + 1)} ${r1(ay - 12)}ZM${r1(ax - 1)} ${r1(ay - 20)}Q${r1(ax - 12)} ${r1(ay - 26)} ${r1(ax - 14)} ${r1(ay - 16)}Q${r1(ax - 12)} ${r1(ay - 6)} ${r1(ax - 1)} ${r1(ay - 12)}Z`, SIL)]),
    eye(w.head[0] + 1, w.head[1], 0.9, '#ffd040', -1),
    specks(R, 40, 0, 10, 200, 124, '#ffb070', 0.3, 1.1), specks(R, 20, 0, 0, 200, 100, '#d8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BR enchantment 5: a vast blood-red pact sigil burning in a violet sky over a ruined city, fire pouring from its lines onto the broken towers as bat-winged shapes wheel through the smoke. */
export function ebr5() {
  const R = rng(97205);
  const city = house(8, 118, 16, 12) + 'M28 118V84h10v34Z' + 'M42 118V96l6 -10 6 10v22Z' + house(60, 118, 18, 10) + 'M82 118V76h4l2 6 3 -4 3 6v34Z' + house(100, 118, 16, 14) + 'M120 118V90h12v28Z' + 'M136 118V98l7 -12 7 12v20Z' + house(154, 118, 18, 12) + 'M176 118V82h8l2 4 4 -2v34Z';
  return svg(defsBR(), [
    rect('url(#sky)'), pool('sig', 100, 40, 70, '#ff3a2a', 0.6), pool('v', 100, 20, 90, '#8a2aa8', 0.45),
    `<g filter="url(#glow)" opacity=".9">${glyph(100, 40, 28, '#ff3a1a', 10)}${stroke('M78 24H122L100 62ZM100 24V48M90 34l10 6 10 -6M84 18q-6 -6 -4 -12M116 18q6 -6 4 -12', 2, '#ff3a1a')}</g>`,
    glyph(100, 40, 28, '#ffc080', 10), stroke('M78 24H122L100 62ZM100 24V48M90 34l10 6 10 -6M84 18q-6 -6 -4 -12M116 18q6 -6 4 -12', 0.8, '#ffe0b0'),
    beam(100, 66, 80, 112, 2, 16, 'url(#fire)', 0.45), beam(100, 66, 132, 112, 2, 14, 'url(#fire)', 0.4),
    path(cloud(30, 90, 34) + cloud(170, 88, 34) + cloud(100, 100, 30), '#4a1a3a', 'opacity=".6" filter="url(#smoke)"'),
    ground(118, '#140608'),
    path(flames(R, 22, 4, 196, 110, 6, 22, 3, 7), 'url(#fire)', 'opacity=".85"'),
    g('filter="url(#rim)"', [path(city, SIL), path(Array.from({ length: 9 }, () => bat(between(R, 14, 186), between(R, 60, 90), between(R, 0.5, 0.9))).join(''), SIL)]),
    path('M31 92h3v4h-3ZM84 88h2v4h-2ZM124 98h3v3h-3ZM179 92h3v4h-3Z', '#ffb040'),
    path(flames(R, 12, 4, 196, 128, 3, 9, 2, 4), 'url(#fire)', 'opacity=".7"'),
    specks(R, 50, 0, 0, 200, 130, '#ffb070', 0.3, 1.1), specks(R, 20, 0, 0, 200, 80, '#d8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BR enchantment 6: a horned demon lord standing on a mound of skulls above a lava lake, wings spread and arms raised, a ring of violet hellfire turning above his head. */
export function ebr6() {
  const R = rng(97206);
  const d = biped({ x: 100, ground: 106, h: 62, build: 1.4, stance: 1.1, armL: [1.2, -0.6, 2.0, -1.8], armR: [1.2, -0.6, 2.0, -1.8] });
  const wl = membraneWing(d.head[0] - 8, d.shoulderY + 4, 58, 20, -1), wr = membraneWing(d.head[0] + 8, d.shoulderY + 4, 58, 20, 1);
  const skulls = [[70, 112], [84, 108], [98, 106], [112, 107], [126, 110], [76, 118], [92, 116], [108, 116], [124, 118], [62, 120], [138, 120], [100, 122]];
  const [hx, hy] = d.head;
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 100, 30, 80, '#9a2ab8', 0.6),
    `<g transform="translate(${hx} ${r1(hy - 14)}) scale(1 .32)"><g filter="url(#glow)">${glyph(0, 0, 30, '#c84aff', 12)}</g>${glyph(0, 0, 30, '#f0c8ff', 12)}</g>`,
    path(flames(R, 12, hx - 30, hx + 30, hy - 12, 4, 10, 2, 4), '#c86aff', 'opacity=".7"'),
    ridge(R, 100, 4, 6, '#2a0a10'),
    path('M-6 112Q100 100 206 112V146H-6Z', '#ff5a1a', 'filter="url(#glow)"'), path('M-6 114Q100 104 206 114V146H-6Z', '#c8401a'), stroke('M0 122q30 -4 60 0t60 0t80 -2M10 130q40 -4 80 0t100 0', 1.2, '#ffd070', 'opacity=".8"'),
    path(flames(R, 20, 0, 200, 118, 4, 14, 3, 6), 'url(#fire)'),
    g('filter="url(#rim)"', [path(wl.skin + wr.skin, SIL), fig(d), path(horns(d, 1.4), SIL), path('M54 126Q60 108 80 104Q100 100 120 104Q140 108 146 126Z', SIL)]),
    ...skulls.map(([x, y]) => path(skullD(x, y, 0.8), '#d8c8b0', `stroke="${SIL}" stroke-width=".4"`) + sockets(x, y, 0.8, '#3a0a10')).join(''),
    eye(hx - 3, hy, 1.4, '#ffd040'), eye(hx + 3, hy, 1.4, '#ffd040', -1),
    ...[d.hands.L, d.hands.R].map(([x, y]) => fireball(x, y - 3, 4)).join(''),
    path('M-6 132Q100 126 206 132V146H-6Z', '#2a0806'),
    specks(R, 40, 0, 0, 200, 130, '#ffb070', 0.3, 1.1), specks(R, 20, 0, 0, 200, 80, '#d8a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BR enchantment 7: a vast burning gate torn open in the sky over a world in flames, a violet void inside it and winged demons pouring out over tiny burning towns and an army below. */
export function ebr7() {
  const R = rng(97207);
  const demons = [[100, 50, 22], [72, 68, 16], [130, 66, 18], [52, 44, 12], [150, 42, 13], [86, 86, 12], [118, 88, 11], [34, 74, 9], [170, 76, 10]].map(([x, y, h]) => impOf(x, y, h, { armL: [1.0, -0.4, 1.8, -0.8], armR: [1.0, -0.4, 1.8, -0.8] }).svg).join('');
  return svg(defsBR(), [
    rect('url(#sky)'), pool('glow', 100, 46, 100, '#ff5a1a', 0.5),
    `<ellipse cx="100" cy="46" rx="70" ry="38" fill="#ff6a1a" opacity=".6" filter="url(#glow)"/>`,
    `<ellipse cx="100" cy="46" rx="64" ry="34" fill="#2a0638"/>`, pool('void', 100, 46, 60, '#9a3ad8', 0.7),
    path(flames(R, 30, 30, 170, 82, 6, 16, 3, 6), 'url(#fire)', 'opacity=".9"'),
    `<ellipse cx="100" cy="46" rx="66" ry="36" fill="none" stroke="#ffc060" stroke-width="2"/>`,
    ...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, x = 100 + Math.cos(a) * 66, y = 46 + Math.sin(a) * 36; return path(`M${r1(x - 2.4)} ${r1(y)}L${r1(x)} ${r1(y - 3.4)}L${r1(x + 2.4)} ${r1(y)}L${r1(x)} ${r1(y + 3.4)}Z`, '#fff2b0'); }).join(''),
    g('filter="url(#rim)"', [demons]),
    path('M-6 112L30 104L70 110L100 102L140 110L170 104L206 110V146H-6Z', '#140606'),
    path(flames(R, 30, 0, 200, 118, 6, 20, 3, 7), 'url(#fire)'),
    path('M-6 124Q100 118 206 124V146H-6Z', '#100406'),
    path(house(10, 126, 7, 5) + house(19, 126, 6, 4) + 'M27 126v-10h3v10Z' + house(166, 126, 7, 5) + house(175, 126, 6, 4) + 'M184 126v-9h3v9Z', SIL, 'stroke="#ffb090" stroke-width=".3"'),
    path(flames(R, 8, 8, 34, 122, 3, 8, 1.4, 2.6) + flames(R, 8, 164, 190, 122, 3, 8, 1.4, 2.6), 'url(#fire)'),
    troop(R, 60, 140, 132, 6, '#0b0a0c'),
    specks(R, 60, 0, 0, 200, 130, '#ffb070', 0.3, 1.2), specks(R, 24, 30, 10, 170, 80, '#e0b0ff', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ red-green */

/** A lean wolf in a full running stride facing right, feet near y = 22, in local units. */
const wolfRunD = smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z'
  + taper([[10, 0, 5.6], [20, 8, 4], [30, 14, 2.8], [36, 16, 2.2]]) + taper([[6, 2, 5.6], [10, 12, 4], [8, 20, 2.8], [12, 22, 2.2]])
  + taper([[-20, 2, 6.4], [-30, 10, 4.6], [-38, 18, 3], [-46, 20, 2.2]]) + taper([[-16, 4, 6.4], [-18, 14, 4.6], [-24, 20, 3], [-20, 22, 2.2]])
  + taper([[-26, -6, 3.2], [-38, -10, 2.2], [-50, -8, 0.9]]);

/** RG enchantment 2: a lean wolf at full stride through a green pine forest, a lasting mantle of fire streaming back from its shoulders and a bright green rune collar glowing at its throat. */
export function erg2() {
  const R = rng(97302);
  return svg(defsRG(), [
    rect('url(#sky)'), pool('sun', 100, 96, 70, '#ff8a2a', 0.55),
    g('', Array.from({ length: 9 }, (_, i) => pine(8 + i * 23 + between(R, -4, 4), 112, between(R, 30, 46), '#1e3a1a'))),
    ground(112, '#1a2a10'),
    g('', [pine(10, 130, 70, '#0e1a0c'), pine(192, 130, 64, '#0e1a0c')]),
    pool('w', 100, 92, 44, '#ff6a1a', 0.6),
    `<g transform="translate(102 94) scale(1.25) rotate(-4)">`,
    path(flames(R, 7, -24, 8, -9, 6, 14, 3, 5), 'url(#fire)', 'transform="skewX(40)"'),
    g('filter="url(#rim)"', [solid(wolfRunD)]),
    path(flames(R, 6, -22, 10, -10, 5, 12, 2.6, 4.4), 'url(#fire)', 'transform="skewX(46)" opacity=".95"'),
    `<g filter="url(#glow)">${stroke('M14 -18q3 6 8 7', 3, '#4aff2a')}</g>`, stroke('M14 -18q3 6 8 7', 1.4, '#f0ffc8'), circ(18, -12, 1.4, '#f0ffc8'),
    circ(31, -16, 1, '#ffe04a'),
    '</g>',
    path(leaves(R, 14, 20, 60, 180, 120, 4), '#7ad84a', 'opacity=".8"'),
    path('M-6 126Q100 120 206 126V146H-6Z', '#121e0c'),
    specks(R, 40, 0, 30, 200, 124, '#ffc060', 0.3, 1.1),
  ]);
}


/** A wild boar charging right: blunt snout, short legs, bristle mane; feet near y = 16. */
const boarC = (x, y, s) => {
  const body = smooth([[-24, 0], [-22, -10], [-10, -16], [4, -18], [14, -14], [20, -6], [18, 4], [4, 8], [-16, 7]]) + smooth([[12, -13], [22, -10], [30, -5], [36, -3], [37.4, 0], [37, 4], [30, 6], [22, 5], [14, 2]]) + 'M18 -12l-7 -6 9 1Z'
    + taper([[12, 4, 5], [18, 10, 3.6], [22, 15, 2.8]]) + taper([[6, 6, 5], [4, 12, 3.6], [1, 16, 2.8]]) + taper([[-16, 4, 6], [-23, 10, 4], [-29, 14, 3]]) + taper([[-10, 6, 6], [-10, 12, 4], [-6, 16, 3]])
    + taper([[-23, -4, 1.4], [-28, -7, 1], [-31, -3, 0.6]]);
  const Q = rng(x * 3 + y), bristle = Array.from({ length: 16 }, (_, i) => { const t = i / 15, bx = 16 - t * 34, by = -14 - Math.sin(t * Math.PI) * 4 + (t < 0.15 ? 2 : 0); return `M${r1(bx)} ${r1(by)}l${r1(between(Q, -2, 0))} ${r1(-between(Q, 3, 6))}`; }).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})"><g filter="url(#rim)">${solid(body)}${stroke(bristle, 1.1)}</g>${path('M30 5q5 1 6 -5q1 6 -5 8Z', '#f4ecd8', `stroke="${SIL}" stroke-width=".3"`)}<ellipse cx="36.6" cy="1" rx=".8" ry="1.6" fill="#3a2418"/>${eye(26, -5, 0.9, '#ffd040')}</g>`;
};

/** RG enchantment 3: a wild boar charging head-down through the forest wrapped in a burning aura, a green rune of growth glowing on its flank and leaves whirling in its wake. */
export function erg3() {
  const R = rng(97303);
  return svg(defsRG(), [
    rect('url(#sky)'), pool('back', 120, 80, 80, '#ff7a2a', 0.5),
    g('', [oak(R, 20, 108, 50, '#1e3a1a'), oak(R, 176, 108, 54, '#1e3a1a'), oak(R, 140, 104, 34, '#24441e'), oak(R, 52, 104, 30, '#24441e')]),
    ground(112, '#1c2a10'),
    pool('aura', 100, 98, 50, '#ff5a1a', 0.75),
    path(flames(R, 10, 46, 76, 116, 8, 20, 4, 7), 'url(#fire)', 'opacity=".9"'),
    boarC(100, 100, 1.5),
    `<g transform="translate(100 100) scale(1.5)">${glowLine('M-6 -8l4 -4 4 4 -4 4ZM-2 -12v-3M-2 -4v3', 0.8, '#6aff3a', '#e8ffc0')}</g>`,
    path(leaves(R, 20, 4, 70, 70, 124, 4.4), '#7ad84a'), path(leaves(R, 8, 4, 70, 70, 124, 4), '#ffb040'),
    path(cloud(40, 122, 18) + cloud(20, 126, 14), '#6a4a2a', 'opacity=".5" filter="url(#smoke)"'),
    path('M-6 126Q100 120 206 126V146H-6Z', '#121e0c'),
    specks(R, 40, 40, 30, 200, 124, '#ffc060', 0.3, 1.1),
  ]);
}

/** RG enchantment 4: an elf druid on a hilltop with staff raised into a storm, red lightning and a rain of glowing green leaves pouring down onto a forest springing up below. */
export function erg4() {
  const R = rng(97304);
  const e = biped({ x: 62, ground: 106, h: 72, build: 0.95, stance: 1.0, robe: 1, armL: [-0.6, 0.8, -1.0, 1.6], armR: [0.6, -1.0, 0.6, -2.2] });
  const u = e.unit, [hx, hy] = e.head, [sx, sy] = e.hands.R;
  const ears = `M${r1(hx - u * 0.5)} ${r1(hy)}L${r1(hx - u * 1.5)} ${r1(hy - u * 0.8)}L${r1(hx - u * 0.4)} ${r1(hy + u * 0.3)}ZM${r1(hx + u * 0.5)} ${r1(hy)}L${r1(hx + u * 1.5)} ${r1(hy - u * 0.8)}L${r1(hx + u * 0.4)} ${r1(hy + u * 0.3)}Z`;
  return svg(defsRGs(), [
    rect('url(#sky)'), pool('st', sx, 26, 70, '#ff7a2a', 0.5),
    path(cloud(60, 20, 40) + cloud(120, 16, 46) + cloud(176, 24, 36), '#3a1a10', 'opacity=".85" filter="url(#smoke)"'),
    zap(bolt(sx, 14, sx + 2, sy - 22, 4411, 5, 5), 1.6, '#ff6a1a', '#fff0c0'), zap(bolt(126, 18, 146, 104, 4412, 8, 8), 2.2, '#ff4a1a', '#fff0c0'), zap(bolt(170, 22, 178, 100, 4413, 7, 7), 1.6, '#ff4a1a', '#fff0c0'),
    `<circle cx="146" cy="106" r="10" fill="#ff8a2a" opacity=".6" filter="url(#glow)"/>`,
    path(leaves(R, 40, 80, 24, 196, 100, 4), '#8af05a', 'opacity=".9"'),
    ridge(R, 104, 3, 6, '#2a3a14'),
    g('', Array.from({ length: 8 }, (_, i) => pine(108 + i * 13 + between(R, -3, 3), 122, between(R, 10, 26), '#1a3a14'))),
    pool('grow', 150, 112, 50, '#8aff5a', 0.6),
    path('M-6 146V108Q30 96 80 102Q110 108 120 146Z', '#120c08'),
    g('filter="url(#rim)"', [fig(e), path(ears, SIL), solid(taper([[sx, sy + 18, 1.6], [sx, sy - 18, 1.2]]))]),
    `<circle cx="${r1(sx)}" cy="${r1(sy - 20)}" r="5" fill="#ff8a2a" opacity=".6" filter="url(#glow)"/>`, circ(sx, sy - 20, 2, '#fff0c0'),
    specks(R, 30, 90, 20, 200, 120, '#c8ff9a', 0.3, 1.1), specks(R, 20, 0, 20, 200, 120, '#ffc060', 0.3, 1),
  ]);
}

/** RG enchantment 5: a great bear roaring on a forest ridge before an erupting volcano, wreathed in fire along its back and bound in glowing green vine-runes. */
export function erg5() {
  const R = rng(97305);
  return svg(defsRG(), [
    rect('url(#sky)'), pool('erupt', 150, 30, 70, '#ff6a1a', 0.7),
    path('M100 100L136 42H160L196 100Z', '#2a0e08'), path(flames(R, 8, 140, 156, 44, 10, 26, 4, 8), 'url(#fire)'),
    stroke('M146 44Q140 70 128 98M152 44Q160 70 172 98', 1.8, '#ff8a2a'),
    path(cloud(150, 18, 26) + cloud(124, 12, 20), '#3a1a10', 'opacity=".8" filter="url(#smoke)"'),
    g('', Array.from({ length: 10 }, (_, i) => pine(4 + i * 21 + between(R, -4, 4), 112, between(R, 18, 34), '#1e3a1a'))),
    ground(110, '#1a2a10'),
    pool('b', 96, 84, 46, '#ff5a1a', 0.6),
    path(flames(R, 16, 66, 116, 74, 12, 26, 4, 7), 'url(#fire)'),
    `<g filter="url(#rim)">${bearS(94, 100, 1.6, 1)}</g>`,
    `<g transform="translate(94 100) scale(1.6)">${eye(30, -14, 0.6, '#ffd040', -1)}${path('M36 -8l2 -1 0 2Z', '#e0d0b0')}${glowLine('M-14 -14q0 10 2 20M4 -16q0 12 -2 22', 0.5, '#6aff3a', '#e0ffc0')}</g>`,
    path(leaves(R, 12, 40, 70, 160, 100, 3.6), '#8af05a'),
    path('M-6 126Q100 118 206 126V146H-6Z', '#121e0c'),
    specks(R, 40, 0, 0, 200, 124, '#ffc060', 0.3, 1.1),
  ]);
}

/** RG enchantment 6: a giant treant crowned with fire striding through a volcanic forest, lava glowing in the cracks of its bark and green leaves and embers storming around it over tiny trees. */
export function erg6() {
  const R = rng(97306);
  const t = treant(100, 128, 0.9, { crown: 'leaf', seed: 33, armL: [[-14, -78, 9], [-26, -70, 7], [-34, -58, 5], [-38, -46, 3]], armR: [[14, -78, 9], [26, -88, 7], [36, -96, 5], [42, -102, 3]], eye: '#ffd040', bark: '#ff6a1a', lift: 0 });
  const [cx, cy] = t.at(0, -106);
  return svg(defsRGs(), [
    rect('url(#sky)'), pool('back', 100, 50, 100, '#ff7a2a', 0.55),
    path('M-6 100L30 64L50 74L70 100ZM140 100L170 58L206 90Z', '#2a1a0c'), path(flames(R, 4, 26, 34, 66, 6, 14, 3, 5) + flames(R, 4, 166, 174, 60, 6, 14, 3, 5), 'url(#fire)'),
    g('', Array.from({ length: 14 }, (_, i) => pine(4 + i * 14.5 + between(R, -3, 3), 122, between(R, 10, 18), '#1a3a14'))),
    ground(120, '#1a2a10'),
    g('filter="url(#rim)"', [t.body]), t.over,
    path(flames(R, 16, cx - 28, cx + 28, cy + 10, 10, 26, 4, 8), 'url(#fire)', 'opacity=".9"'),
    path(leaves(R, 50, 6, 10, 194, 118, 4), '#8af05a', 'opacity=".9"'),
    stroke('M60 140q20 -8 40 -6q24 2 46 -4', 1.6, '#ff8a2a', 'opacity=".8"'),
    path('M-6 132Q100 126 206 132V146H-6Z', '#121e0c'),
    specks(R, 50, 0, 0, 200, 130, '#ffc060', 0.3, 1.2),
  ]);
}
