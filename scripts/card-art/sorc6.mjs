// Sorceries, part 6: two-color blue-green and white-red, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, glyph, vortex, wave, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsUG = (extra) => base([[0, '#06202a'], [0.55, '#2a6a6a'], [1, '#a8d8b0']], '#d8fff0', extra);
const defsSea = (extra = []) => base([[0, '#5ab8a8'], [0.45, '#1a5a5a'], [1, '#04161c']], '#c8fff0', extra);
const defsWR = (extra) => base([[0, '#2a0e0a'], [0.55, '#a84a1a'], [1, '#f8e0a0']], '#fff4d0', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const kneelLegs = (b, dir, gy) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };

/* blue-green helpers */
const fish = (x, y, s, dir = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})"><path d="M8 0Q2 -5 -6 -3L-11 -7L-10 0L-11 7L-6 3Q2 5 8 0Z" fill="${fill}"/></g>`;
const kelp = (R, x, base, h, w = 3) => { let d = ''; const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x + Math.sin(t * 5 + x) * 5 * t, base - h * t, w * (1 - t * 0.6)]); } d += taper(pts); for (let i = 1; i < 6; i++) { const [px, py] = pts[i], s = i % 2 ? 1 : -1, L = between(R, 6, 10) * (1 - i / 8); d += `M${r1(px)} ${r1(py)}q${r1(s * L * 0.5)} ${r1(-L * 0.6)} ${r1(s * L)} ${r1(-L * 0.3)}q${r1(-s * L * 0.4)} ${r1(L * 0.4)} ${r1(-s * L)} ${r1(L * 0.3)}Z`; } return d; };
const bubbles = (R, n, x0, y0, x1, y1, col = '#d8fff0') => Array.from({ length: n }, () => `<circle cx="${r1(between(R, x0, x1))}" cy="${r1(between(R, y0, y1))}" r="${r1(between(R, 0.6, 1.8))}" fill="none" stroke="${col}" stroke-width=".5" opacity=".8"/>`).join('');
const waterfall = (x, y0, y1, w) => path(`M${r1(x - w / 2)} ${y0}h${w}l${r1(w * 0.3)} ${y1 - y0}h${r1(-w * 1.6)}Z`, 'url(#fall)');

/* white-red helpers */
const knight = (x, y, s, opt = {}) => {
  const lance = opt.lance ? taper([[-8, -20, 2], [24, -22, 1.6], [62, -24, 0.8]]) + 'M-2 -24l6 2-6 3Z' : '';
  const sword = opt.sword ? blade(10, -26, -60, 18, 2) : '';
  const arm = opt.sword ? taper([[0, -24, 2.4], [6, -28, 1.8], [10, -27, 1.4]]) : taper([[0, -24, 2.4], [6, -20, 1.8], [10, -21, 1.4]]);
  return `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + 'M24 -32l1 -5 3 4Z' + taper([[12, 2, 4], [22, 8, 3], [28, 6, 2.4]]) + taper([[8, 2, 4], [14, 12, 3], [22, 14, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.4], [-32, 12, 2.4]]) + taper([[-12, 2, 5], [-16, 12, 3.4], [-22, 16, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2], [-34, 6, 1]]) + taper([[0, -14, 5], [0, -26, 4.4], [-1, -30, 3.6]]) + 'M-4.6 -33V-38Q-1 -42 2.6 -38V-33Z' + 'M-1 -41q-6 -4 -10 0q5 -1 10 2Z' + arm + lance + sword + taper([[-2, -14, 3], [4, -6, 2.4], [2, 2, 2]]), SIL)}</g>`;
};
const flag = (x, y, w, h, fill = '#f8f0e0', wave1 = 3) => path(`M${x} ${y}q${r1(w * 0.5)} ${-wave1} ${w} 0l-3 ${r1(h / 2)}l3 ${r1(h / 2)}q${r1(-w * 0.5)} ${-wave1} ${-w} 0Z`, fill, `stroke="${SIL}" stroke-width=".5"`);
const sunMark = (x, y, r, col = '#e8a020') => circ(x, y, r, col) + stroke(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `M${r1(x + Math.cos(a) * r * 1.3)} ${r1(y + Math.sin(a) * r * 1.3)}L${r1(x + Math.cos(a) * r * 1.9)} ${r1(y + Math.sin(a) * r * 1.9)}`; }).join(''), r * 0.35, col);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const castle = (x, y, s, fill = '#2a1a14') => `<g transform="translate(${x} ${y}) scale(${s})">${path('M-40 0V-30h6v-4h4v4h6v-4h4v4h6V-30H0V-50h-4v-4h4v4h4v-4h4v4h4v-4h4v4h-4V-30h8v-4h4v4h6v-4h4v4h6V0Z', fill)}${path('M-4 0V-12a4 4 0 0 1 8 0V0Z', '#0a0606')}</g>`;

/* ------------------------------------------------------------------ blue-green */

/** UG sorcery 2: a hooded sage kneeling on one knee at the rocky edge of a glowing tide pool, both hands cupped around a spiraled nautilus shell as green fronds sprout and uncurl from its open mouth. */
export function sug2() {
  const R = rng(96002);
  const cx = 119, cy = 72, r = 8;
  const body = smooth([[76, 98], [78, 82], [84, 70], [92, 63], [99, 63], [103, 70], [101, 84], [98, 98]])
    + taper([[84, 94, 13], [88, 106, 10], [90, 114, 8]]) + taper([[90, 113, 7.5], [78, 115, 6.5], [68, 115, 5]]) + 'M70 112L60 116H70Z'
    + taper([[90, 92, 12], [104, 94, 9.5], [107, 96, 8.5]]) + taper([[106, 95, 8], [106, 106, 6.5], [106, 113, 5.5]]) + smooth([[102, 111], [108, 110], [114, 114, 0], [114, 116, 0], [101, 116, 0]])
    + smooth([[103, 47], [107, 49], [108, 53], [109.5, 55.5, 0], [107.5, 56.5], [107, 60], [103, 62], [99, 60], [97, 54], [99, 49]])
    + smooth([[95, 66], [92, 56], [95, 48], [101, 44.5], [106, 46.5], [104, 49], [100, 52], [99, 58], [100, 66]])
    + taper([[90, 67, 6], [99, 80, 5], [111, 84, 4.4]]) + taper([[111, 84, 4.6], [118, 85, 4.4], [124, 82, 3.6], [126, 77, 2.4]])
    + taper([[96, 67, 6.2], [104, 77, 5.2], [111, 80, 4.6]]) + taper([[111, 80, 4.6], [113, 76, 3.6], [114, 72, 2.4]]);
  const spiral = Array.from({ length: 60 }, (_, i) => { const t = (i / 59) * Math.PI * 3.2, rr = r * Math.exp(-0.2 * t); return `${i ? 'L' : 'M'}${r1(cx + Math.cos(t) * rr * 0.92)} ${r1(cy - Math.sin(t) * rr * 0.92)}`; }).join('');
  const ribs = Array.from({ length: 7 }, (_, i) => { const t = (i / 7) * Math.PI * 2, rr = r * Math.exp(-0.2 * t); return `M${r1(cx + Math.cos(t) * rr * 0.4)} ${r1(cy - Math.sin(t) * rr * 0.4)}L${r1(cx + Math.cos(t) * rr * 0.95)} ${r1(cy - Math.sin(t) * rr * 0.95)}`; }).join('');
  const mx = cx + r * 0.95, my = cy - 1;
  return svg(defsUG(), [
    rect('url(#sky)'), moon(166, 28, 9, '#e8fff0', 2.4), ridge(R, 88, 4, 4, '#1a4a4a'),
    path('M-6 116Q50 110 112 114L118 146H-6Z', '#1a2a2a'), path('M112 114Q160 108 206 112V146H118Z', '#14201e'),
    `<ellipse cx="154" cy="127" rx="44" ry="10" fill="#2a9a8a"/>`, pool('tp', 154, 127, 40, '#8affd0', 0.6), `<ellipse cx="154" cy="127" rx="44" ry="10" fill="none" stroke="#d8fff0" stroke-width=".8" opacity=".8"/>`,
    path('M104 116q4 -6 12 -4q6 2 6 8q-4 6 -10 4ZM194 118q4 -6 10 -4v10h-8Z', '#0e1816'), stroke('M140 124q6 -2 12 0M164 128q8 -2 14 0', 0.6, '#d8fff0', 'opacity=".6"'),
    circ(146, 122, 1.6, '#e8a0b0'), circ(176, 129, 1.4, '#ffd08a'),
    pool('sh', cx, cy, 26, '#8affc8', 0.55),
    circ(cx, cy, r, '#f4ead8', `stroke="${SIL}" stroke-width=".8"`), stroke(ribs, 0.7, '#c88a5a'), stroke(spiral, 1.1, '#8a5a3a'),
    `<ellipse cx="${r1(mx)}" cy="${r1(my)}" rx="2" ry="4" fill="#2a1a14"/>`,
    g('filter="url(#rim)"', [solid(body)]),
    stroke(`M${r1(mx)} ${r1(my)}q2 -10 -2 -18q-3 -6 2 -8q4 0 2 4M${r1(mx)} ${r1(my)}q8 -6 14 -14q3 -4 6 -1q1 4 -3 4M${r1(mx)} ${r1(my)}q10 2 16 -2q4 -2 5 2q-1 3 -4 1`, 1.4, '#6ae85a'),
    path(`M${r1(mx - 2)} ${r1(my - 12)}q-4 -2 -6 -6q5 1 6 6ZM${r1(mx + 7)} ${r1(my - 8)}q3 -4 7 -4q-2 4 -7 4ZM${r1(mx + 11)} ${r1(my + 1)}q2 -4 6 -5q-1 4 -6 5Z`, '#8aff6a'),
    sparkles(R, 10, cx - 6, cy - 34, cx + 36, cy - 4, '#d8fff0', 1.6), specks(R, 20, 0, 0, 200, 86, '#d8fff0', 0.3, 0.8, 0.6),
  ]);
}

/** UG sorcery 3: a merfolk shaman with a long fish tail floating in a sunlit kelp forest, arms raised over a swirling green-blue orb as the kelp spirals up around it and a school of fish circles. */
export function sug3() {
  const R = rng(96003);
  const m = biped({ x: 100, ground: 120, h: 60, build: 1.0, armL: [0.9, -0.9, 0.9, -2.2], armR: [0.9, -0.9, 0.9, -2.2] });
  const u = m.unit;
  const tail = taper([[100, m.hipY - u * 0.4, u * 1.6], [96, m.hipY + u * 1.6, u * 1.2], [104, m.hipY + u * 3.2, u * 0.7], [118, m.hipY + u * 3.8, u * 0.45]]) + `M${r1(118)} ${r1(m.hipY + u * 3.8)}l8 -9l-2 9l6 6Z`;
  const fin = `M${r1(m.head[0] + u * 0.4)} ${r1(m.head[1] - u * 0.6)}l5 -4l-1 5Z`;
  const orbY = m.hands.L[1] - 8;
  return svg(defsSea([lin('shaft', [[0, '#e8fff0', 0.5], [1, '#e8fff0', 0]])]), [
    rect('url(#sky)'), path('M30 -2h14l-30 148h-18ZM120 -2h10l-10 148h-16ZM160 -2h16l14 148h-18Z', 'url(#shaft)'),
    path(['20', '44', '150', '178', '64', '134'].map((x, i) => kelp(R, +x, 146, between(R, 70, 120), i > 3 ? 2.4 : 3.4)).join(''), '#0e2e22', 'opacity=".9"'),
    path('M-6 132Q60 124 100 130Q150 124 206 132V146H-6Z', '#0a1612'),
    `<clipPath id="mtop"><rect x="-10" y="-10" width="220" height="${r1(m.hipY + 2)}"/></clipPath>`,
    g('filter="url(#rim)"', [`<g clip-path="url(#mtop)">${fig(m)}</g>`, path(tail + fin, SIL)]),
    pool('orb', 100, orbY, 26, '#6affd0', 0.7), circ(100, orbY, 6, '#e8fff0'), vortex(100, orbY, 16, '#c8fff0', 5, 1),
    stroke('M60 140C40 100 70 70 100 60M140 140C160 100 130 70 100 60', 1.2, '#6ae8a8', 'opacity=".6" stroke-dasharray="3 4"'),
    ...[[40, 50, 0.6, 1], [52, 40, 0.5, 1], [150, 46, 0.6, -1], [162, 58, 0.5, -1], [140, 90, 0.5, -1], [58, 88, 0.55, 1], [46, 98, 0.45, 1]].map(([x, y, s, d]) => fish(x, y, s, d, '#0a2a2a')).join(''),
    bubbles(R, 18, 60, 10, 140, 120), specks(R, 30, 0, 0, 200, 130, '#c8fff0', 0.3, 0.9, 0.6),
  ]);
}

/** UG sorcery 4: a huge octopus hauling itself out of a jungle lagoon at dusk, tentacles coiled around palm trunks on the shore, as a druid on a rock calls it up. */
export function sug4() {
  const R = rng(96004);
  const head = smooth([[82, 96], [76, 70], [86, 46], [104, 40], [122, 48], [128, 72], [120, 96]]);
  const arm = (pts) => taper(pts);
  const arms = arm([[86, 92, 12], [64, 98, 9], [46, 90, 6], [38, 74, 4], [44, 66, 2.6], [50, 70, 1.6]]) + arm([[94, 96, 12], [80, 110, 9], [60, 114, 6], [42, 112, 3.4]]) + arm([[114, 94, 12], [136, 100, 9], [150, 90, 6], [148, 72, 4], [140, 66, 2.6], [136, 72, 1.4]]) + arm([[118, 96, 11], [140, 110, 8], [164, 112, 5], [180, 104, 2.6]]) + arm([[104, 98, 10], [108, 112, 7], [100, 120, 4]]);
  const palm = (x, y, h, lean) => taper([[x, y, 3.4], [x + lean * 0.5, y - h * 0.5, 2.6], [x + lean, y - h, 1.8]]) + [-1.2, -0.4, 0.4, 1.2, 2].map((a) => { const tx = x + lean, ty = y - h; return taper([[tx, ty, 2.4], [tx + Math.cos(a) * 9, ty - 4 + Math.sin(a) * 2, 1.8], [tx + Math.cos(a) * 16, ty + 4, 0.6]]); }).join('');
  const d = biped({ x: 178, ground: 106, h: 30, build: 0.95, robe: 1, armL: [0.9, -0.8, 1.4, -2.0], armR: [0.6, -1.0, 0.8, -2.2] });
  return svg(defsUG(), [
    rect('url(#sky)'), circ(30, 40, 30, '#e8ffd0', 'opacity=".3" filter="url(#glow)"'), ridge(R, 74, 4, 5, '#164040'),
    path('M-6 100H206V146H-6Z', '#1a6a6a'), stroke('M-6 102H206', 1, '#d8fff0', 'opacity=".5"'),
    path('M160 106q10 -12 30 -8q14 2 18 8Z', '#142420'), specks(R, 30, 0, 20, 200, 100, '#d8fff0', 0.4, 1.2),
    g('filter="url(#rim)"', [solid(palm(40, 110, 50, -6) + palm(150, 110, 44, 8) + head + arms), fig(d), path(cowl(d, -1), SIL)]),
    eye(92, 72, 2, '#ffe04a', -1), eye(116, 72, 2, '#ffe04a'),
    pool('dh', d.hands.L[0], d.hands.L[1], 10, '#c8ffe0', 0.8),
    path(cloud(56, 112, 10) + cloud(146, 112, 10) + cloud(100, 120, 12), '#e8fff0', 'opacity=".6"'),
    stroke(`M${r1(d.hands.L[0])} ${r1(d.hands.L[1])}Q150 40 128 52`, 1, '#c8ffe0', 'opacity=".6" stroke-dasharray="2 3"'),
  ]);
}

/** UG sorcery 5: a druid on a moonlit shore raising a staff, summoning a great stag with glowing coral antlers that wades out of the breaking surf toward her. */
export function sug5() {
  const R = rng(96005);
  const st = `<g transform="translate(124 110) scale(1.5)">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [10, -12], [14, -4], [10, 2], [-14, 2]]) + taper([[8, -9, 7], [14, -20, 5], [16, -26, 4]]) + 'M14 -28L24 -25L28 -21L26 -19L18 -20L13 -23Z' + 'M15 -28l-5 -4 2 5Z' + taper([[8, 0, 3.4], [10, 9, 2.6], [10, 16, 2]]) + taper([[4, 0, 3.4], [2, 9, 2.6], [4, 16, 2]]) + taper([[-14, 0, 4], [-18, 8, 2.8], [-16, 16, 2]]) + taper([[-10, 1, 4], [-8, 9, 2.8], [-10, 16, 2]]) + 'M-20 -10l-4 2 4 2Z', SIL)}</g>`;
  const ant = 'M144 72q-4 -12 -12 -18M138 60q-8 -2 -12 -8M140 66q-10 2 -14 -2M134 56q2 -6 -2 -10M148 72q6 -12 16 -16M156 62q2 -8 8 -12M160 58q8 0 12 -6M152 66q10 2 14 -2';
  const d = biped({ x: 42, ground: 120, h: 50, build: 0.95, robe: 1, armL: [0.2, 1.2, 0.3, 2.3], armR: [0.8, -0.8, 1.2, -2.0] });
  const [sx, sy] = d.hands.R;
  return svg(defsUG(), [
    rect('url(#sky)'), moon(100, 30, 12, '#f0fff8', 3), path(cloud(30, 40, 20) + cloud(176, 30, 24), '#2a5a5a', 'opacity=".6"'),
    path('M-6 96H206V146H-6Z', '#1a5a6a'), stroke('M-6 98H206', 0.8, '#e8fff0', 'opacity=".4"'),
    g('', Array.from({ length: 7 }, (_, i) => pine(i * 10 - 4, 98, between(R, 20, 30), '#0e2a26'))),
    path('M-6 120Q40 112 76 118L90 146H-6Z', '#2a3a2a'),
    g('filter="url(#rim)"', [st, fig(d), path(cowl(d, 1), SIL), stroke(`M${r1(sx)} ${r1(sy - 12)}L${r1(sx + 1)} ${r1(sy + 30)}`, 2)]),
    stroke(ant, 5, '#ff8aa8', 'opacity=".35" filter="url(#glow)"'), stroke(ant, 1.8, '#ffb0c0'),
    pool('sf', sx, sy - 12, 12, '#a8ffe0', 0.9), circ(sx, sy - 12, 2, '#ffffff'), stroke(`M${r1(sx)} ${r1(sy - 12)}Q90 40 140 60`, 1, '#a8ffe0', 'opacity=".6" stroke-dasharray="2 3"'),
    wave(96, 196, 124, 14, '#2a8a9a'), path(cloud(110, 122, 10) + cloud(150, 124, 12) + cloud(186, 122, 10), '#e8fff0', 'opacity=".75"'),
    sparkles(R, 14, 110, 40, 190, 110, '#ffd0e0', 1.8), specks(R, 30, 0, 0, 200, 100, '#e8fff0', 0.3, 0.9, 0.6),
  ]);
}

/** UG sorcery 6: a druid with arms raised inside a swirl of green-blue light, as a ring of creatures around her evolves step by step from fish to frog to lizard to a striding horned beast. */
export function sug6() {
  const R = rng(96006);
  const d = biped({ x: 100, ground: 118, h: 46, build: 0.95, robe: 1, armL: [0.9, -0.8, 1.4, -2.0], armR: [0.9, -0.8, 1.4, -2.0] });
  const frog = `<g transform="translate(36 70) scale(1.1)">${solid(smooth([[-9, 4], [-9, -1], [-3, -5], [4, -6], [10, -3], [12, 0, 0], [7, 3], [0, 5]]) + 'M4 -6a2.6 2.6 0 1 0 .01 0Z' + taper([[-5, 0, 6], [0, 4, 3.6]]) + taper([[0, 5, 2.2], [-9, 7, 1.6], [-14, 7, 1]]) + taper([[6, 2, 2.2], [8, 7, 1.6], [11, 8, 1]]), SIL)}</g>`;
  const lizard = `<g transform="translate(88 30) scale(1.1)">${solid(smooth([[-12, 1], [-10, -3], [4, -4], [12, -2], [14, 1], [4, 3]]) + 'M12 -3L22 -2L23 1L14 2Z' + taper([[-10, 0, 3], [-22, 2, 1.8], [-30, -2, 0.6]]) + taper([[6, 1, 2], [10, 5, 1.4], [13, 6, 1]]) + taper([[-6, 1, 2], [-10, 5, 1.4], [-13, 6, 1]]), SIL)}</g>`;
  const beast = `<g transform="translate(160 64) scale(1.15)">${solid(smooth([[-16, 0], [-14, -9], [-2, -11], [10, -9], [14, -3], [10, 3], [-12, 3]]) + taper([[10, -6, 7], [16, -13, 5]]) + 'M14 -16L24 -14L26 -10L18 -8Z' + 'M16 -16q-2 -8 -8 -10q8 0 10 8Z' + taper([[9, 1, 3.4], [12, 8, 2.6], [14, 14, 2]]) + taper([[5, 2, 3.4], [4, 9, 2.6], [2, 14, 2]]) + taper([[-11, 1, 4], [-15, 8, 2.8], [-14, 14, 2]]) + taper([[-7, 2, 4], [-6, 9, 2.8], [-8, 14, 2]]) + taper([[-15, -6, 2], [-22, -2, 1.2]]), SIL)}</g>`;
  const ring = 'M44 96C10 70 40 30 80 22C120 14 170 30 168 64C166 92 140 104 120 100';
  return svg(defsUG(), [
    rect('url(#sky)'), ridge(R, 104, 4, 5, '#1a4a3a'), ground(118, '#14281e'),
    pool('c', 100, 72, 70, '#6affb0', 0.35), stroke(ring, 6, '#6affd0', 'opacity=".3" filter="url(#glow)"'), stroke(ring, 1.2, '#d8fff0', 'opacity=".9"'),
    path('M100 118L60 90M100 118L36 70M100 118L88 30M100 118L160 64', 'none', 'stroke="#c8fff0" stroke-width=".5" opacity=".35"'),
    g('filter="url(#rim)"', [fig(d), path(cowl(d, 1), SIL), fish(44, 96, 0.9, -1), frog, lizard, beast]),
    circ(40, 63, 0.9, '#ffe04a'), eye(184, 51, 0.9, '#ffe04a'), eye(112, 30, 0.6, '#ffe04a'),
    ...[d.hands.L, d.hands.R].map(([x, y], i) => pool(`h${i}`, x, y, 8, '#c8fff0', 0.9)).join(''),
    `<ellipse cx="100" cy="118" rx="30" ry="4" fill="none" stroke="#6affd0" stroke-width="1"/>`,
    sparkles(R, 16, 20, 10, 190, 110, '#d8fff0', 2), specks(R, 30, 0, 0, 200, 118, '#a8ffd0', 0.3, 0.9),
  ]);
}

/** UG sorcery 7: a whole forested island heaving up out of the sea, roots and waterfalls pouring off its raw underside, tiny ships tossed in the swell below. */
export function sug7() {
  const R = rng(96007);
  const isle = 'M30 64Q60 52 100 54Q150 50 176 66L164 78L150 92L132 100L118 116L104 104L92 120L80 102L64 96L46 82Z';
  const roots = taper([[80, 100, 3], [76, 116, 2], [70, 128, 1]]) + taper([[118, 112, 3], [122, 124, 2], [128, 132, 1]]) + taper([[150, 90, 2.4], [160, 104, 1.6], [158, 116, 0.8]]) + taper([[52, 86, 2.4], [42, 100, 1.6], [44, 110, 0.8]]) + taper([[104, 104, 2], [102, 120, 1.4]]);
  const ship = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-12 0Q-8 5 0 5Q8 5 12 -1L13 -4Z" fill="${SIL}"/><path d="M0 0V-14" stroke="${SIL}" stroke-width="1"/><path d="M1 -13Q8 -9 8 -2H1Z" fill="#e8f0f0"/></g>`;
  return svg(defsUG([lin('fall', [[0, '#e8fff0', 0.9], [1, '#6ab8c8', 0.2]], 0, 1)]), [
    rect('url(#sky)'), rays(100, 60, 50, 150, 22, '#e8ffd0', 1, 0.25), path(cloud(30, 30, 24) + cloud(172, 24, 28), '#4a8a8a', 'opacity=".6"'),
    g('', Array.from({ length: 12 }, (_, i) => (i % 3 ? pine : (x, y, h, f) => oak(R, x, y, h, f))(40 + i * 11 + between(R, -3, 3), 62 - Math.sin((i / 11) * Math.PI) * 6, between(R, 14, 24), '#0e2a1e'))),
    g('filter="url(#rim)"', [solid(isle + roots, SIL)]),
    waterfall(46, 82, 128, 6), waterfall(150, 92, 128, 7), waterfall(92, 118, 130, 5), waterfall(126, 100, 130, 4),
    path('M-6 122H206V146H-6Z', '#1a5a6a'), wave(-6, 60, 124, 10, '#2a7a8a'), wave(140, 206, 124, 12, '#2a7a8a'),
    path(cloud(46, 124, 12) + cloud(92, 128, 14) + cloud(130, 126, 12) + cloud(150, 124, 12), '#e8fff0', 'opacity=".8"'),
    g('filter="url(#rim)"', [ship(20, 128, 0.8, -12), ship(182, 130, 0.9, 14)]),
    specks(R, 30, 0, 118, 200, 140, '#e8fff0', 0.3, 1.1), sparkles(R, 10, 10, 8, 190, 40, '#e8ffd0', 2),
  ]);
}

/** UG sorcery 8+: a colossal sea serpent crowned with kelp and coral rearing out of a vast tidal wave over a coastal town, its coils looping through the sea for miles. */
export function sug8() {
  const R = rng(96008);
  const neck = taper([[150, 146, 30], [138, 110, 26], [120, 70, 22], [112, 46, 18], [118, 28, 15]]);
  const head = 'M110 30L118 16L134 12L160 18L178 26L174 32L160 34L172 40L154 44L132 42L116 40Z';
  const crest = 'M120 18l-4 -8 8 6l2 -10 4 10l6 -8 0 10ZM110 40l-12 4 10 -8l-12 -4 14 0Z';
  const coils = taper([[30, 100, 4], [40, 86, 14], [56, 82, 16], [68, 96, 14], [72, 104, 4]]) + taper([[78, 104, 4], [86, 92, 12], [98, 90, 12], [104, 102, 4]]) + taper([[172, 100, 3], [180, 90, 9], [190, 88, 9], [198, 98, 3]]);
  return svg(defsUG([lin('wv', [[0, '#c8fff0'], [0.4, '#2a9a9a'], [1, '#06303a']], 0, 1)]), [
    rect('url(#sky)'), path(cloud(40, 30, 40) + cloud(180, 60, 30), '#1a3a3a', 'opacity=".7" filter="url(#smoke)"'),
    rays(140, 28, 30, 140, 20, '#d8fff0', 0.8, 0.25),
    path('M-6 104C40 96 70 98 100 100C150 104 180 94 206 98V146H-6Z', 'url(#wv)'),
    g('filter="url(#rim)"', [solid(coils + neck + head + crest)]), eye(150, 24, 2.2, '#ffe04a'),
    stroke('M118 28q-4 20 -6 40M126 60q-6 30 4 60', 2, '#4ae88a', 'opacity=".7"'), path('M112 30q-8 4 -10 12q6 -4 10 -6ZM120 70q-10 6 -10 16q6 -8 10 -8ZM128 100q10 6 10 14q-6 -6 -10 -6Z', '#4ae88a'),
    path('M-6 120C20 90 40 84 60 92C50 96 48 104 56 110C70 98 90 104 100 120V146H-6Z', '#2a8a9a', 'opacity=".9"'), stroke('M-6 120C20 90 40 84 60 92C50 96 48 104 56 110', 1.4, '#e8fff0'),
    path('M100 132V124h5v-4h3v4h6v8ZM120 132V122h4l2 -4 2 4h4v10ZM140 132V126h10v6ZM160 132V120h4v-3h3v3h4v12ZM176 132V124h10v8Z', '#0e1a1a'), path('M104 126h2v2h-2ZM164 124h2v2h-2Z', '#ffd890'),
    g('', Array.from({ length: 6 }, (_, i) => pine(96 + i * 18, 134, between(R, 8, 12), '#0a1a16'))), path('M-6 134H206V146H-6Z', '#0a1614'),
    specks(R, 40, 0, 84, 100, 134, '#e8fff0', 0.3, 1.2), sparkles(R, 10, 100, 0, 200, 60, '#d8fff0', 2),
  ]);
}

/* ------------------------------------------------------------------ white-red */

/** WR sorcery 2: a lone knight kneeling at dawn with head bowed, gripping the pole of a war banner planted beside him as it catches fire with golden sunlight. */
export function swr2() {
  const R = rng(97002);
  const k = kneelR(84, 120, 56, 1, { armL: [-0.4, 1.2, -0.2, 2.2], armR: [0.9, -0.2, 1.9, -0.4] });
  const [hx, hy] = k.b.hands.R;
  const px = hx + 1;
  return svg(defsWR(), [
    rect('url(#sky)'), circ(150, 104, 22, '#fff4c0', 'filter="url(#glow)"'), rays(150, 104, 24, 120, 20, '#fff0b0', 0.8, 0.35), ridge(R, 108, 3, 5, '#5a2a14'), ground(120, '#3a1a0a'),
    g('filter="url(#rim)"', [k.svg, path(helmOf(k.b), SIL), stroke(`M${r1(px)} 30V122`, 2.2), path(blade(k.b.hands.L[0] - 1, k.b.hands.L[1] - 4, 92, 22, 2.4), SIL)]),
    flag(px + 1, 32, 34, 22, '#f8f0e0'), sunMark(px + 18, 43, 4, '#e8801a'),
    path(flames(R, 5, px + 4, px + 34, 34, 6, 12, 3, 5), 'url(#fire)', 'opacity=".85"'),
    pool('b', px + 18, 43, 26, '#fff0b0', 0.5), sparkles(R, 14, 60, 10, 180, 100, '#fff4d0', 2), specks(R, 30, 0, 0, 200, 120, '#ffd080', 0.3, 1),
  ]);
}

/** WR sorcery 3: a war captain on a rock thrusting a flaming sword skyward and roaring a battle cry, a spearman and a horn-blower rallying to either side beneath a sun banner. */
export function swr3() {
  const R = rng(97003);
  const c = biped({ x: 100, ground: 104, h: 58, build: 1.15, stance: 1.2, armL: [0.6, 0.9, 0.7, 1.9], armR: [0.6, -1.0, 0.7, -2.4] });
  const sp = biped({ x: 40, ground: 128, h: 46, build: 1.05, stance: 1.3, armL: [-0.6, -0.6, -0.9, -1.8], armR: [0.4, 1.0, 0.6, 1.8] });
  const hb = biped({ x: 160, ground: 128, h: 46, build: 1.05, stance: 1.1, armL: [-0.9, 0.2, -1.4, -0.6], armR: [-0.2, 0.9, -0.9, 0.2] });
  const [sx, sy] = c.hands.R;
  const [hx, hy] = hb.hands.L;
  return svg(defsWR(), [
    rect('url(#sky)'), circ(100, 40, 26, '#fff4c0', 'opacity=".5" filter="url(#glow)"'), rays(100, 40, 20, 120, 24, '#fff0b0', 0.8, 0.3), ground(128, '#3a1a0a'),
    path('M70 128L76 106L92 102L118 102L128 110L134 128Z', '#2a140a'),
    g('filter="url(#rim)"', [fig(c), path(helmOf(c), SIL), fig(sp), path(helmOf(sp), SIL), fig(hb), path(helmOf(hb), SIL),
      stroke(`M${r1(sp.hands.L[0] + 4)} ${r1(sp.hands.L[1] + 14)}L${r1(sp.hands.L[0] - 6)} ${r1(sp.hands.L[1] - 26)}`, 1.6), path(`M${r1(sp.hands.L[0] - 6)} ${r1(sp.hands.L[1] - 26)}l-2 -8 4 6Z`, SIL),
      path(blade(sx, sy, -88, 26, 2.6), SIL), stroke(`M28 128V64`, 1.6)]),
    path(blade(sx, sy - 6, -88, 20, 1.6), 'url(#fire)'), path(flames(R, 5, sx - 4, sx + 4, sy - 22, 6, 14, 2, 4), 'url(#fire)'), pool('s', sx, sy - 22, 18, '#fff0b0', 0.8),
    flag(29, 64, 26, 16, '#f8f0e0'), sunMark(42, 72, 3, '#d8601a'),
    path(`M${r1(hb.head[0] - 2)} ${r1(hb.head[1] + 3)}Q${r1(hx + 2)} ${r1(hy + 4)} ${r1(hx - 8)} ${r1(hy - 6)}L${r1(hx - 16)} ${r1(hy - 18)}L${r1(hx - 6)} ${r1(hy - 14)}Q${r1(hx + 4)} ${r1(hy)} ${r1(hb.head[0])} ${r1(hb.head[1] + 1)}Z`, '#e8b040', `stroke="${SIL}" stroke-width=".6"`),
    stroke(`M${r1(hx - 18)} ${r1(hy - 24)}q-4 -4 0 -8M${r1(hx - 24)} ${r1(hy - 22)}q-6 -6 0 -12M${r1(hx - 30)} ${r1(hy - 20)}q-8 -8 0 -16`, 0.9, '#fff4d0', 'opacity=".85"'),
    specks(R, 30, 0, 0, 200, 126, '#ffd080', 0.3, 1.1),
  ]);
}

/** WR sorcery 4: three armored knights in a thundering lance charge across a sunlit field, pennants streaming from their lowered lances and dust rolling behind. */
export function swr4() {
  const R = rng(97004);
  const ks = [[24, 88, 0.6], [72, 104, 0.78], [132, 121, 1.0]];
  return svg(defsWR(), [
    rect('url(#sky)'), circ(170, 40, 18, '#fff4c0', 'filter="url(#glow)"'), rays(170, 40, 16, 90, 18, '#fff0b0', 0.8, 0.3), ridge(R, 96, 4, 5, '#6a3018'), ground(112, '#4a2410'),
    path(cloud(10, 116, 22) + cloud(-4, 100, 18) + cloud(30, 106, 16), '#d8a070', 'opacity=".55" filter="url(#smoke)"'),
    g('filter="url(#rim)"', ks.map(([x, y, s]) => knight(x, y, s, { lance: 1 }))),
    ...ks.map(([x, y, s], i) => { const lx = x + 34 * s, ly = y - 22.5 * s; return flag(r1(lx), r1(ly), r1(12 * s), r1(6 * s), i === 2 ? '#f8f0e0' : '#d8401a', 1.5); }).join(''),
    sunMark(132 + 40, 121 - 19.5, 1.4, '#e8801a'),
    specks(R, 30, 0, 100, 200, 140, '#ffd080', 0.3, 1.2), sparkles(R, 8, 10, 10, 140, 60, '#fff4d0', 2),
  ]);
}

/** WR sorcery 5: crusaders cranking a great trebuchet that hurls a blazing sunstone in a high arc at a castle wall, the far tower already bursting into flame. */
export function swr5() {
  const R = rng(97005);
  const tre = 'M20 124L40 70L60 124H54L40 86L26 124ZM18 124H64V120H18Z';
  const armT = taper([[40, 72, 3.4], [16, 92, 2.6], [8, 98, 2]]) + taper([[40, 72, 3], [76, 34, 2]]) + 'M8 94h10v12h-10Z';
  const w1 = biped({ x: 78, ground: 124, h: 30, build: 1.05, stance: 1.3, armL: [-0.8, 0.4, -1.6, 0.2], armR: [-0.4, 0.8, -1.4, 0.6] });
  const w2 = biped({ x: 94, ground: 124, h: 28, build: 1.05, stance: 1.0, armL: [-0.6, -0.8, -0.8, -2.2], armR: [0.6, -0.8, 0.8, -2.2] });
  return svg(defsWR(), [
    rect('url(#sky)'), path(cloud(160, 30, 30), '#6a2a14', 'opacity=".5" filter="url(#smoke)"'), ground(124, '#3a1a0a'),
    castle(164, 124, 1.0, '#2a1610'), path(flames(R, 8, 150, 180, 80, 8, 22, 3, 6), 'url(#fire)'), pool('hit', 166, 80, 22, '#ffc04a', 0.7),
    g('filter="url(#rim)"', [solid(tre + armT), fig(w1), path(helmOf(w1), SIL), fig(w2), path(helmOf(w2), SIL)]),
    stroke('M78 32Q120 -6 156 60', 1.6, '#ffc04a', 'opacity=".6" stroke-dasharray="3 3"'), fireball(124, 22, 6), path(flames(R, 4, 118, 128, 16, 4, 8, 2, 3), 'url(#fire)', 'transform="rotate(-110 124 22)"'),
    specks(R, 30, 100, 20, 200, 120, '#ffb050', 0.3, 1.1), sparkles(R, 6, 0, 0, 100, 60, '#fff4d0', 2),
  ]);
}

/** WR sorcery 6: a winged angel of sunfire with a flaming sword soaring over a long crusade of marching soldiers and banners, the whole column lit gold beneath a blazing sun. */
export function swr6() {
  const R = rng(97006);
  const a = biped({ x: 100, ground: 86, h: 50, build: 1.0, robe: 1, armL: [0.8, -0.4, 1.2, 0.4], armR: [0.8, -1.0, 1.0, -2.2] });
  const [sx, sy] = a.hands.R;
  const banners = [30, 62, 132, 170].map((x, i) => stroke(`M${x} 128V${100 + (i % 2) * 4}`, 1, '#1a0a06') + flag(x, 100 + (i % 2) * 4, 10, 7, i % 2 ? '#d8401a' : '#f8f0e0', 1.5)).join('');
  return svg(defsWR(), [
    rect('url(#sky)'), circ(100, 40, 30, '#fff8d0', 'opacity=".6" filter="url(#glow)"'), rays(100, 44, 26, 150, 28, '#fff0b0', 1, 0.35),
    ridge(R, 112, 3, 6, '#6a3018'), ground(124, '#3a1a0a'),
    troop(R, 4, 196, 130, 9, '#140806'), troop(R, 10, 190, 124, 7, '#2a1208'), banners,
    g('filter="url(#rim)"', [path(spreadWing(96, a.shoulderY + 4, 46, 26, -1, 7) + spreadWing(104, a.shoulderY + 4, 46, 26, 1, 7), SIL), fig(a), path(blade(sx, sy, -80, 24, 2.6), SIL)]),
    circ(a.head[0], a.head[1] - 1, 6, 'none', 'stroke="#fff4c0" stroke-width="1"'),
    path(blade(sx, sy - 5, -80, 20, 1.4), 'url(#fire)'), path(flames(R, 5, sx, sx + 8, sy - 22, 6, 14, 2, 4), 'url(#fire)'), pool('s', sx + 4, sy - 22, 16, '#fff0b0', 0.8),
    sparkles(R, 16, 20, 10, 180, 110, '#fff4d0', 2), specks(R, 30, 0, 0, 200, 120, '#ffd080', 0.3, 1),
  ]);
}

/** WR sorcery 7: a vast golden sun sigil blazing open in the sky, hurling slanting columns of golden-red holy fire onto a besieged castle's walls as a siege tower drops its drawbridge onto the battlements and a crusader army with ladders and banners storms forward. */
export function swr7() {
  const R = rng(97007);
  const tower = 'M64 112L67 60H83L86 112ZM65 60v-6h3v3h3v-3h4v3h3v-3h3v3h3v-6Z' + 'M82 58L110 64L110 67L82 62Z';
  const wheels = circ(68, 112, 3.6, SIL) + circ(82, 112, 3.6, SIL);
  const ladders = (x0, y0, x1, y1) => { const n = 6; let d = `M${x0} ${y0}L${x1} ${y1}M${x0 + 4} ${y0}L${x1 + 4} ${y1}`; for (let i = 1; i < n; i++) { const t = i / n; d += `M${r1(x0 + (x1 - x0) * t)} ${r1(y0 + (y1 - y0) * t)}h4`; } return d; };
  const col = (x0, y0, x1, y1, w0, w1) => beam(x0, y0, x1, y1, w0, w1, 'url(#hf)', 0.92) + beam(x0, y0, x1, y1, w0 * 0.3, w1 * 0.3, '#fff4c0', 0.85);
  return svg(defsWR([lin('hf', [[0, '#fff0a0'], [0.4, '#ffb03a'], [1, '#d8301a']], 1, 0.6)]), [
    rect('url(#sky)'), pool('sg', 46, 28, 40, '#fff4c0', 0.7), rays(46, 28, 22, 120, 26, '#ffe08a', 0.8, 0.3), glyph(46, 28, 20, '#fff4c0', 12), sunMark(46, 28, 6, '#ffe08a'),
    g('filter="url(#rim)"', [path('M100 108V64h6v-5h5v5h6v-5h5v5h6V36h-4v-5h4v4h4v-4h4v4h4v-4h4v5h-4v28h8v-5h5v5h6v-5h5v5h8v-5h5v5h6V108Z', SIL)]), path('M150 108V94a6 6 0 0 1 12 0V108Z', '#2a1208'), path('M136 46h4v6h-4ZM112 72h3v5h-3ZM184 72h3v5h-3Z', '#ffb04a'),
    col(58, 36, 140, 32, 2, 5), col(60, 40, 176, 58, 2, 7), col(56, 42, 120, 60, 2, 5),
    path(flames(R, 4, 132, 148, 36, 6, 14, 3, 5) + flames(R, 6, 164, 190, 62, 6, 16, 3, 6) + flames(R, 4, 112, 128, 62, 5, 12, 3, 5), 'url(#fire)'),
    pool('w', 150, 60, 34, '#ffb04a', 0.45), path(cloud(186, 40, 18), '#4a1a0a', 'opacity=".5" filter="url(#smoke)"'),
    path('M-6 110Q60 104 120 108T206 106V146H-6Z', '#3a1a0a'), path('M-6 100H100V112H-6Z', '#3a1a0a'),
    g('filter="url(#rim)"', [solid(tower) + wheels, stroke(ladders(176, 112, 186, 66), 1.2), stroke(ladders(126, 112, 136, 66), 1.2)]),
    stroke('M68 72h14M68 84h14M68 96h14M68 72L82 96M82 72L68 96', 0.7, '#c8804a', 'opacity=".7"'), stroke('M83 60L110 65.5M76 54L108 64', 0.6, '#c8804a', 'opacity=".8"'),
    troop(R, 0, 200, 124, 8, '#1a0a06'), troop(R, 4, 196, 138, 11, '#0b0a0c'),
    ...[20, 104, 150].map((x, i) => stroke(`M${x} 138V${110 - (i % 2) * 4}`, 1, '#0b0a0c') + flag(x, 110 - (i % 2) * 4, 10, 7, i % 2 ? '#d8401a' : '#f8f0e0', 1.2)).join(''),
    specks(R, 30, 100, 30, 200, 100, '#ffb050', 0.3, 1.1), sparkles(R, 8, 0, 0, 110, 70, '#fff4d0', 2),
  ]);
}
