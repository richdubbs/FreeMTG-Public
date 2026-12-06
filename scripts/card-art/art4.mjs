// Artifacts, part 4: two-color crafted objects and machines for black-green, black-red, red-green, blue-black and blue-green.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, specks, smooth, rimFilter, rng, between, r1, moon, sparkle, solid, blobPath, flame } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, blade } from './pairs2.mjs';
import { SIL, pool, stroke, beam, glyph, sparkles, bolt, zap } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsBG = (s, x) => base(s ?? [[0, '#0a0614'], [0.5, '#2e1640'], [1, '#3e6a24']], '#c8ffa0', x);
const defsBR = (s, x) => base(s ?? [[0, '#0a0410'], [0.5, '#3a0c2a'], [1, '#c0401a']], '#ffb0a0', x);
const defsRG = (s, x) => base(s ?? [[0, '#0e2a14'], [0.5, '#4a6a1e'], [1, '#f08a2a']], '#ffe0a0', x);
const defsUB = (s, x) => base(s ?? [[0, '#06081e'], [0.55, '#24206a'], [1, '#3a6aa8']], '#cfc4ff', x);
const defsUG = (s, x) => base(s ?? [[0, '#0a2a3e'], [0.55, '#1e6a70'], [1, '#9ad8a0']], '#d4ffe8', x);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const lit = (kids) => g('filter="url(#rim)"', kids);

/** A toothed gear outline with a hub hole. */
const gearD = (x, y, r, n = 10, hole = 0.35) => { let d = ''; for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r * 1.2 : r; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return d + `ZM${r1(x + r * hole)} ${r1(y)}a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(-r * hole * 2)} 0a${r1(r * hole)} ${r1(r * hole)} 0 1 0 ${r1(r * hole * 2)} 0Z`; };
const gearS = (x, y, r, n, fill, extra = '') => path(gearD(x, y, r, n), fill, `fill-rule="evenodd" ${extra}`);
const ringD = (cx, cy, r) => `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
const spokesD = (cx, cy, r0, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return `M${r1(cx + Math.cos(a) * r0)} ${r1(cy + Math.sin(a) * r0)}L${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`; }).join('');
const rivets = (pts, col, r = 0.7) => pts.map(([x, y]) => circ(x, y, r, col)).join('');
/** A glowing gem: halo, colored body, white glint. */
const gem = (x, y, r, col) => `${circ(x, y, r * 3, col, 'opacity=".45" filter="url(#glow)"')}${circ(x, y, r, col)}${circ(x - r * 0.3, y - r * 0.3, r * 0.4, '#ffffff')}`;
const glowStroke = (d, w, col, core) => stroke(d, w * 3, col, 'opacity=".5" filter="url(#glow)"') + stroke(d, w, core);
const trim = (d, col, w = 0.7, op = 0.85) => stroke(d, w, col, `opacity="${op}"`);
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}v${r1(2 * s)}h${r1(-8 * s)}v${r1(-2 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><path d="M${r1(x)} ${r1(y + 2.6 * s)}l${r1(-0.9 * s)} ${r1(1.6 * s)}h${r1(1.8 * s)}Z"/></g>`;
const teethL = (x, y, s, col) => stroke(`M${r1(x - 3 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}M${r1(x - 1 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}M${r1(x + 1 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}M${r1(x + 3 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}`, 0.35 * s, col);
/** A glowing-eyed skull in a given bone color. */
const skullG = (x, y, s, boneC, eyeC) => path(skullD(x, y, s), boneC, `stroke="${SIL}" stroke-width="${r1(0.5 * s)}"`) + sockets(x, y, s, SIL) + circ(x - 2.4 * s, y + 0.5 * s, 0.7 * s, eyeC) + circ(x + 2.4 * s, y + 0.5 * s, 0.7 * s, eyeC) + teethL(x, y, s, SIL);
const bone = (x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = (-dy / n) * w * 0.55, ny = (dx / n) * w * 0.55; return taper([[x0, y0, w * 0.7], [x0 + dx * 0.5, y0 + dy * 0.5, w * 0.5], [x1, y1, w * 0.7]]) + blobPath(x0 + nx, y0 + ny, w * 0.5) + blobPath(x0 - nx, y0 - ny, w * 0.5) + blobPath(x1 + nx, y1 + ny, w * 0.5) + blobPath(x1 - nx, y1 - ny, w * 0.5); };
const cultist = (x, gy, h, dir = 1) => { const k = h / 20; return `<g transform="translate(${r1(x)} ${gy}) scale(${r1(k * dir)} ${r1(k)})">${solid(smooth([[-5, 0], [-3.4, -10], [-2.6, -15], [-1.6, -18.6], [0.6, -19.6], [2.6, -18], [3, -15], [3.6, -10], [5, 0]]) + taper([[1.6, -13.5, 2], [4.6, -10, 1.6], [7, -11.5, 1.3]]))}</g>`; };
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
/** Chain links along a quadratic curve. */
const chain = (x0, y0, cx, cy, x1, y1, n, s) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1; const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy); const a = (Math.atan2(dy, dx) * 180) / Math.PI + (i % 2 ? 90 : 0); return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(s * (i % 2 ? 0.6 : 1.2))}" ry="${r1(s * 0.6)}" fill="none" stroke="${SIL}" stroke-width="${r1(s * 0.45)}" transform="rotate(${r1(a)} ${r1(x)} ${r1(y)})"/>`; }).join('');
/** One leaf from (x, y), length s, pointing at angle a (radians). */
const leaf = (x, y, s, a) => { const tx = x + Math.cos(a) * s, ty = y + Math.sin(a) * s, mx = (x + tx) / 2, my = (y + ty) / 2, nx = -Math.sin(a) * s * 0.32, ny = Math.cos(a) * s * 0.32; return `M${r1(x)} ${r1(y)}Q${r1(mx + nx)} ${r1(my + ny)} ${r1(tx)} ${r1(ty)}Q${r1(mx - nx)} ${r1(my - ny)} ${r1(x)} ${r1(y)}Z`; };
/** A tuft of moss: a fan of small leaves rising from (x, y). */
const moss = (R, x, y, s, n = 6, down = false, sz = Math.min(s, 6)) => Array.from({ length: n }, (_, i) => leaf(x + between(R, -s, s), y, between(R, sz * 0.7, sz * 1.2), (down ? Math.PI / 2 : -Math.PI / 2) + ((i - (n - 1) / 2) / n) * 2 + between(R, -0.2, 0.2))).join('');
const capD = (x, top, w) => `M${r1(x - w / 2)} ${r1(top)}Q${r1(x - w * 0.48)} ${r1(top - w * 0.5)} ${r1(x)} ${r1(top - w * 0.52)}Q${r1(x + w * 0.48)} ${r1(top - w * 0.5)} ${r1(x + w / 2)} ${r1(top)}Q${r1(x)} ${r1(top - w * 0.1)} ${r1(x - w / 2)} ${r1(top)}Z`;
const stemD = (x, gy, h, w, lean = 0) => taper([[x, gy, w * 0.24], [x + lean * 0.5, gy - h * 0.5, w * 0.16], [x + lean, gy - h, w * 0.14]]);
const capGlow = (x, top, w, col, spot = '#f4ffe0') => path(capD(x, top, w), col, 'filter="url(#glow)" opacity=".7"') + path(capD(x, top, w), col, `stroke="${SIL}" stroke-width=".6"`) + circ(x - w * 0.18, top - w * 0.3, w * 0.05, spot) + circ(x + w * 0.12, top - w * 0.36, w * 0.04, spot) + circ(x + w * 0.3, top - w * 0.18, w * 0.035, spot);
const deadTree = (x, gy, h, fill, dir = 1) => path(taper([[x, gy, h * 0.1], [x + dir * h * 0.05, gy - h * 0.6, h * 0.06], [x - dir * h * 0.05, gy - h, h * 0.02]]) + taper([[x + dir * h * 0.04, gy - h * 0.5, h * 0.04], [x + dir * h * 0.25, gy - h * 0.7, h * 0.025], [x + dir * h * 0.35, gy - h * 0.72, h * 0.012]]) + taper([[x, gy - h * 0.7, h * 0.03], [x - dir * h * 0.2, gy - h * 0.86, h * 0.018], [x - dir * h * 0.24, gy - h * 0.95, h * 0.01]]), fill);
const tomb = (x, gy, w, h, a = 0, fill = SIL) => path(`M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`, fill, `transform="rotate(${a} ${x} ${gy})"`);
const fishD = () => smooth([[-10, 0], [-4, -5], [4, -6], [10, -3], [13, 0], [10, 3], [4, 5], [-4, 4]]) + 'M-8 0L-18 -8L-15 0L-18 8Z' + 'M-3 -4.6L1 -11L7 -5Z' + 'M1 2L-3 8L6 3.4Z';
const fish = (x, y, s, dir = 1, fill = SIL) => `<g transform="translate(${x} ${y}) scale(${s * dir} ${s})">${solid(fishD(), fill)}</g>`;
const bubbles = (R, n, x0, y0, x1, y1, c) => Array.from({ length: n }, () => `<circle cx="${r1(between(R, x0, x1))}" cy="${r1(between(R, y0, y1))}" r="${r1(between(R, 0.6, 1.8))}" fill="none" stroke="${c}" stroke-width=".5" opacity=".8"/>`).join('');
const ghost = (x, y, s, a = 0, col = '#d8c0ff', op = 0.75) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity="${op}"><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" filter="url(#glow)"/><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" opacity=".8"/><ellipse cx="-2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="0" cy="0" rx="1.2" ry="2" fill="#1a0820"/></g>`;
const kelp = (x, gy, h, sway, w = 3) => taper([[x, gy, w], [x + sway, gy - h * 0.35, w * 0.9], [x - sway * 0.6, gy - h * 0.7, w * 0.7], [x + sway * 0.4, gy - h, w * 0.3]]);
/** A fern frond rising from (x, y): a curved stem with paired leaflets. */
const frond = (x, y, len, a, bend, n = 9) => { let px = x, py = y, ang = a, d = ''; const pts = [[x, y, 1.6]]; for (let i = 0; i < n; i++) { px += Math.cos(ang) * len / n; py += Math.sin(ang) * len / n; pts.push([px, py, 1.6 * (1 - i / n) + 0.3]); const ll = (len / n) * 2.2 * (1 - i / n) + 1.4; d += leaf(px, py, ll, ang - 1.1) + leaf(px, py, ll, ang + 1.1); ang += bend; } return taper(pts) + d; };
const volcano = (x, gy, w, h, fill) => path(`M${r1(x - w)} ${gy}L${r1(x - w * 0.18)} ${r1(gy - h)}h${r1(w * 0.36)}L${r1(x + w)} ${gy}Z`, fill);

/* ------------------------------------------------------------------ black-green */

/** BG artifact 2: a small bone-handled sickle planted in a mossy stump, its crescent blade etched with violet runes and a green gem glowing at its collar among glowing toadstools. */
export function abg2() {
  const R = rng(98201);
  const stump = smooth([[72, 124], [78, 112], [80, 98], [78, 92], [90, 88], [110, 88], [122, 92], [120, 98], [122, 112], [128, 124]]) + taper([[78, 118, 6], [66, 123, 4], [56, 125, 2]]) + taper([[122, 118, 6], [136, 122, 4], [148, 124, 2]]);
  const handle = taper([[100, 92, 5.6], [100, 80, 4.4], [100, 68, 5]]) + blobPath(97.4, 90.5, 2.8) + blobPath(102.6, 90.5, 2.8);
  const collar = 'M94.5 63h11v6h-11Z';
  const bladeD = smooth([[97, 64], [80, 60], [67, 47], [66, 32], [76, 20], [92, 14], [112, 14, 0], [96, 19], [84, 26], [76, 36], [76, 46], [84, 54], [100, 60]]);
  return svg(defsBG(), [
    rect('url(#sky)'), pool('v', 96, 46, 64, '#9a4ad8', 0.55), pool('v2', 160, 30, 30, '#d8b0ff', 0.4),
    deadTree(18, 120, 80, '#1c1026', 1), deadTree(186, 120, 70, '#1c1026', -1), deadTree(40, 120, 44, '#24142e', -1),
    ground(116, '#181a10'), pool('m', 100, 116, 60, '#7aff4a', 0.35),
    lit([path(stump, SIL), path(handle, SIL), path(collar, SIL), path(bladeD, SIL), path(stemD(80, 110, 7, 8, -1) + stemD(86, 114, 5, 6, 1) + stemD(124, 116, 6, 7, 1), SIL)]),
    glowStroke('M111 14.6Q93 18 82 29Q75 38 77 47Q82 56 98 61', 1, '#8aff5a', '#f0fff0'),
    ...[[71, 45], [70, 34], [77, 24], [88, 18]].map(([x, y], i) => glowStroke(i % 2 ? `M${x - 1.6} ${y}l1.6 -2 1.6 2-1.6 2Z` : `M${x} ${y - 2}v4M${x - 1.6} ${y}h3.2`, 0.6, '#c86aff', '#f0d8ff')).join(''),
    trim('M97.5 72v14M102.5 72v14', '#d8ccb0', 0.5, 0.5),
    gem(100, 66, 2, '#8aff5a'),
    path(moss(R, 100, 90, 12, 14) + moss(R, 90, 89, 6, 6) + moss(R, 112, 90, 6, 6), '#5ac83a', `stroke="${SIL}" stroke-width=".3"`),
    stroke('M80 92q-2 6 0 12M120 92q2 5 0 10M86 90q-1 4 1 8', 1.2, '#4aa82a', 'opacity=".9"'),
    path(moss(R, 99, 63, 4, 5), '#7ae84a'),
    capGlow(80, 103, 8, '#9aff6a'), capGlow(86, 109, 6, '#c88aff'), capGlow(124, 110, 7, '#9aff6a'),
    specks(R, 24, 30, 20, 170, 118, '#c8ff9a', 0.3, 1.1), specks(R, 12, 40, 10, 170, 80, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BG artifact 3: a small bone-footed reliquary casket on a grave slab, its lid cracked open on a violet glow and sprouting glowing green mushrooms, a skull boss on its front and moss hanging off its edges. */
export function abg3() {
  const R = rng(98203);
  const box = 'M70 84h60v24h-60Z' + 'M66 106h68v4h-68Z';
  const feet = [72, 128].map((x) => taper([[x, 109, 5], [x - (x < 100 ? 2 : -2), 115, 3.4]]) + blobPath(x - (x < 100 ? 2.6 : -2.6), 116, 2.4)).join('');
  const lid = 'M66 80L69 70Q100 56 131 70L134 80Z';
  const slab = 'M44 117h112l6 7h-124Z';
  return svg(defsBG(), [
    rect('url(#sky)'), moon(40, 26, 8, '#e8d8ff', 2.4), pool('v', 100, 70, 80, '#7a3aa8', 0.5),
    deadTree(176, 122, 78, '#1c1026', -1), tomb(24, 122, 12, 24, -8, '#241a2c'), tomb(150, 122, 10, 18, 6, '#241a2c'),
    ground(120, '#181a10'), pool('m', 100, 122, 70, '#7aff4a', 0.3),
    path('M66 81L72 40H128L134 81Z', '#c86aff', 'opacity=".25" filter="url(#smoke)"'),
    path('M68 80.5h64v4h-64Z', '#e8b0ff'), path('M68 80h64v4h-64Z', '#c86aff', 'filter="url(#glow)"'),
    lit([path(slab, SIL), path(feet, SIL), path(box, SIL), path(lid, SIL), path(stemD(84, 66, 10, 9, -1) + stemD(94, 63, 15, 12, 0) + stemD(112, 63, 10, 9, 1) + stemD(122, 67, 6, 7, 1), SIL)]),
    trim('M70 84h60M69 70Q100 56 131 70M80 84v22M120 84v22', '#8ac85a', 0.7, 0.6),
    rivets([[80, 88], [80, 96], [80, 104], [120, 88], [120, 96], [120, 104]], '#9ac870', 0.8),
    skullG(100, 92, 1.3, '#d8ccb0', '#8aff5a'),
    ...[[74, 95], [126, 95]].map(([x, y]) => `${glyph(x, y, 2.8, '#c86aff', 4)}`).join(''),
    capGlow(84, 56, 9, '#9aff6a'), capGlow(94, 48, 12, '#9aff6a'), capGlow(112, 53, 9, '#c88aff'), capGlow(122, 61, 7, '#9aff6a'),
    path(moss(R, 72, 81, 4, 6, true) + moss(R, 128, 81, 4, 6, true) + moss(R, 104, 64, 5, 6), '#5ac83a', `stroke="${SIL}" stroke-width=".3"`),
    stroke('M70 82q-1 8 1 14M130 82q2 6 0 12M74 82q0 5 1 8', 1.1, '#4aa82a'),
    sparkles(R, 6, 80, 30, 120, 60, '#e8c8ff', 1.4),
    specks(R, 26, 50, 20, 150, 80, '#c8ff9a', 0.3, 1.1), specks(R, 14, 60, 40, 140, 80, '#d8b0ff', 0.3, 0.9, 0.8),
  ]);
}

/** BG artifact 4: a hulking grave-root construct risen from a burial mound, a horned skull for a head with green eyes, roots for limbs, moss and toadstools on its shoulders and a violet heart burning behind bone ribs. */
export function abg4() {
  const R = rng(98204);
  const gy = 124;
  const torso = smooth([[86, 54], [114, 54], [121, 66], [115, 90], [106, 96], [94, 96], [85, 90], [79, 66]]) + blobPath(82, 59, 9) + blobPath(118, 59, 9) + taper([[100, 54, 8], [100, 46, 7]]);
  const armL = taper([[80, 60, 10], [69, 78, 8], [64, 96, 6.4], [62, 104, 5.6]]) + taper([[62, 103, 2.6], [56, 110, 2], [54, 116, 1]]) + taper([[63, 104, 2.6], [62, 112, 2], [63, 118, 1]]) + taper([[64, 103, 2.4], [68, 110, 1.8], [70, 114, 0.8]]);
  const armR = taper([[120, 60, 10], [133, 72, 8], [140, 60, 6.4], [142, 50, 5.6]]) + taper([[142, 51, 2.6], [138, 43, 2], [138, 37, 1]]) + taper([[143, 50, 2.6], [145, 42, 2], [146, 36, 1]]) + taper([[143, 51, 2.4], [150, 46, 1.8], [153, 42, 0.8]]);
  const legs = taper([[92, 92, 12], [88, 108, 10], [86, 120, 9]]) + taper([[108, 92, 12], [112, 108, 10], [114, 120, 9]]) + taper([[86, 119, 4], [76, 124, 2.4], [70, 126, 1]]) + taper([[87, 120, 4], [92, 126, 2]]) + taper([[114, 119, 4], [124, 124, 2.4], [130, 126, 1]]) + taper([[113, 120, 4], [108, 126, 2]]);
  const head = skullD(100, 38, 1.7) + [-1, 1].map((d) => taper([[100 + d * 8, 32, 3.6], [100 + d * 15, 26, 2.6], [100 + d * 16, 17, 1.6], [100 + d * 13, 12, 0.5]])).join('');
  const mound = 'M40 128Q60 116 100 116Q140 116 160 128Z';
  return svg(defsBG([[0, '#0a0614'], [0.45, '#3a1650'], [1, '#2e5a1e']]), [
    rect('url(#sky)'), moon(166, 24, 8, '#e8d8ff', 2.4), pool('v', 100, 70, 84, '#8a3ac8', 0.5),
    deadTree(22, 124, 80, '#1c1026', 1), tomb(176, 124, 12, 22, 7, '#241a2c'), tomb(34, 124, 10, 16, -6, '#241a2c'),
    ground(122, '#181a10'), pool('m', 100, 124, 70, '#7aff4a', 0.4),
    lit([path(mound, SIL), solid(legs + armL + armR + torso), path(head, SIL), path(stemD(80, 52, 7, 8, -1) + stemD(118, 51, 6, 7, 1), SIL)]),
    circ(100, 76, 10, '#b04aff', 'opacity=".7" filter="url(#glow)"'), gem(100, 76, 3.2, '#d880ff'),
    stroke([0, 1, 2].map((i) => `M100 ${66 + i * 7}Q${90 - i} ${63 + i * 7} ${86 + i * 2} ${70 + i * 7}M100 ${66 + i * 7}Q${110 + i} ${63 + i * 7} ${114 - i * 2} ${70 + i * 7}`).join('') + 'M100 62V88', 1.3, '#d8ccb0', 'opacity=".9"'),
    sockets(100, 38, 1.7, '#0b0a0c'), circ(95.9, 39, 1.5, '#9aff5a'), circ(104.1, 39, 1.5, '#9aff5a'), circ(95.9, 39, 3.6, '#9aff5a', 'opacity=".4" filter="url(#glow)"'), circ(104.1, 39, 3.6, '#9aff5a', 'opacity=".4" filter="url(#glow)"'),
    capGlow(80, 46, 8, '#9aff6a'), capGlow(118, 46, 7, '#c88aff'),
    path(moss(R, 84, 52, 6, 8) + moss(R, 116, 52, 5, 6) + moss(R, 100, 28, 4, 5) + moss(R, 100, 117, 30, 18), '#5ac83a', `stroke="${SIL}" stroke-width=".3"`),
    stroke('M70 80q-2 6 0 10M131 68q3 4 2 9M92 100q-1 5 1 9', 1.1, '#4aa82a'),
    specks(R, 28, 20, 20, 180, 120, '#c8ff9a', 0.3, 1.1), specks(R, 14, 40, 20, 160, 100, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BG artifact 6: a huge rot engine in a blighted wood, a riveted iron vat on bone legs turned by a great bone wheel, its stacks belching green spore clouds and a violet furnace grinning behind skull bars as tiny hooded cultists tend it. */
export function abg6() {
  const R = rng(98206);
  const vat = smooth([[72, 50], [150, 50], [158, 60], [158, 92], [150, 100], [72, 100], [64, 92], [64, 60]]);
  const stacks = 'M88 52V22h10v30ZM85 22h16v-4H85ZM126 52V14h10v38ZM123 14h16v-4h-16Z';
  const legs = bone(76, 98, 70, 120, 6) + bone(146, 98, 152, 120, 6) + bone(110, 98, 110, 120, 5);
  const wheel = ringD(42, 82, 28) + ringD(42, 82, 23) + spokesD(42, 82, 3, 24, 8).split('M').filter(Boolean).map((s) => { const [a, b] = s.split('L').map((p) => p.split(' ').map(Number)); return taper([[a[0], a[1], 3], [b[0], b[1], 2.2]]); }).join('') + blobPath(42, 82, 5);
  const axle = taper([[42, 82, 4], [70, 74, 4]]) + 'M38 110h8l6 12H32Z' + taper([[42, 86, 4], [42, 112, 5]]);
  const pipes = taper([[158, 70, 5], [172, 70, 5], [176, 80, 5], [176, 118, 5]]) + 'M170 118h12v4h-12Z';
  const furnace = 'M98 72h28v22h-28Z';
  return svg(defsBG([[0, '#0a0614'], [0.45, '#2a1440'], [0.8, '#2e4a1e'], [1, '#4a7a24']]), [
    rect('url(#sky)'), pool('v', 120, 40, 90, '#8a3ac8', 0.4),
    deadTree(12, 120, 90, '#1a1024', 1), deadTree(192, 120, 84, '#1a1024', -1), ridge(R, 108, 3, 6, '#1e1a22'),
    path(cloud(92, 12, 22) + cloud(132, 4, 26) + cloud(160, 14, 18) + cloud(70, 6, 14), '#6ac83a', 'opacity=".55" filter="url(#smoke)"'),
    path(cloud(96, 16, 10) + cloud(130, 8, 12), '#b8ff7a', 'opacity=".55" filter="url(#soft)"'),
    ground(118, '#141810'), pool('m', 110, 118, 80, '#7aff4a', 0.35),
    lit([`<path d="${wheel}" fill="${SIL}" fill-rule="evenodd"/>`, path(axle + legs, SIL), path(stacks, SIL), path(pipes, SIL), path(vat, SIL)]),
    path(furnace, 'url(#fire)'), path(furnace, '#b04aff', 'opacity=".6"'), circ(112, 83, 16, '#c86aff', 'opacity=".45" filter="url(#glow)"'),
    path(skullD(112, 80, 1.8), SIL, 'opacity=".9"'), sockets(112, 80, 1.8, '#f0c8ff'),
    stroke('M100 72v22M106 72v22M118 72v22M124 72v22', 1.2, SIL, 'opacity=".9"'), stroke('M98 72h28v22h-28Z', 1.6, SIL),
    trim('M64 62h94M64 90h94M84 50v50M140 50v50', '#7ab84a', 0.8, 0.6),
    rivets(Array.from({ length: 10 }, (_, i) => [68 + i * 9.6, 62]).concat(Array.from({ length: 10 }, (_, i) => [68 + i * 9.6, 90])), '#9ac870', 0.8),
    gem(42, 82, 2.4, '#9aff5a'), gem(76, 76, 2, '#9aff5a'), gem(148, 76, 2, '#9aff5a'),
    capGlow(70, 50, 8, '#9aff6a'), capGlow(78, 48, 6, '#c88aff'), capGlow(152, 50, 7, '#9aff6a'), path(stemD(70, 54, 5, 8) + stemD(78, 52, 5, 6) + stemD(152, 54, 5, 7), SIL),
    path(moss(R, 110, 51, 30, 18) + moss(R, 80, 101, 10, 8, true) + moss(R, 140, 101, 10, 8, true), '#5ac83a', `stroke="${SIL}" stroke-width=".3"`),
    stroke('M74 100q-1 8 1 14M96 100q1 6 0 10M128 100q-1 8 1 12M146 100q2 5 0 9', 1.1, '#4aa82a'),
    lit([cultist(18, 124, 14, 1), cultist(190, 124, 13, -1), cultist(160, 124, 12, -1)]),
    path('M154 118q4 -3 8 0', 'none', 'stroke="#8aff5a" stroke-width="1" opacity=".8"'),
    specks(R, 40, 40, 0, 200, 70, '#c8ff9a', 0.3, 1.2), specks(R, 14, 0, 30, 200, 110, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ black-red */

/** BR artifact 2: a round iron bomb cast as a grinning skull, its eye sockets burning violet and its short fuse spitting orange sparks, sitting on a cracked floor with lava glowing in the cracks. */
export function abr2() {
  const R = rng(98302);
  const cx = 100, cy = 84, rr = 26;
  const ball = blobPath(cx, cy, rr) + `M${cx - 7} ${cy - rr - 4}h14v7h-14Z` + `M${cx - 9} ${cy - rr - 6}h18v3h-18Z`;
  const fuse = `M${cx} ${cy - rr - 6}Q${cx + 2} ${cy - rr - 18} ${cx + 12} ${cy - rr - 22}Q${cx + 20} ${cy - rr - 25} ${cx + 22} ${cy - rr - 33}`;
  const sx = cx + 22, sy = cy - rr - 33;
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 60, 40, 70, '#9a3ad8', 0.5), pool('f', 140, 110, 80, '#ff6a2a', 0.5),
    path(cloud(50, 26, 26) + cloud(150, 18, 18), '#4a1a4a', 'opacity=".7" filter="url(#smoke)"'),
    ground(110, '#1a0a0e'),
    stroke('M20 120l14 -4l10 6l18 -3M130 118l16 4l12 -5l20 3M60 128l14 -3l12 4M150 132l12 -4', 1.2, '#ff7a2a', 'opacity=".85"'),
    stroke('M20 120l14 -4l10 6l18 -3M130 118l16 4l12 -5l20 3', 3, '#ff4a1a', 'opacity=".4" filter="url(#glow)"'),
    `<ellipse cx="${cx}" cy="110" rx="30" ry="4" fill="#000" opacity=".5"/>`,
    lit([path(ball, SIL), stroke(fuse, 2, SIL)]),
    path(skullD(cx, cy - 6, 2.8), '#2a0e18', 'stroke="#c8303a" stroke-width=".9"'),
    circ(cx - 6.7, cy - 4.9, 6, '#b04aff', 'opacity=".6" filter="url(#glow)"'), circ(cx + 6.7, cy - 4.9, 6, '#b04aff', 'opacity=".6" filter="url(#glow)"'),
    sockets(cx, cy - 6, 2.8, '#d880ff'), circ(cx - 6.7, cy - 4.9, 1.4, '#ffffff'), circ(cx + 6.7, cy - 4.9, 1.4, '#ffffff'),
    teethL(cx, cy - 6, 2.8, '#c8303a'),
    stroke(`M${cx - rr + 3} ${cy + 8}Q${cx} ${cy + 22} ${cx + rr - 3} ${cy + 8}`, 1.4, '#6a2a2a'), rivets(Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8, x = cx - rr + 3 + (2 * rr - 6) * t; return [x, cy + 8 + 14 * 4 * t * (1 - t) * 0.5 + 0.3]; }), '#d86a4a', 0.8),
    trim(`M${cx - 20} ${cy - 16}A${rr - 2} ${rr - 2} 0 0 1 ${cx + 2} ${cy - rr + 2}`, '#ffb0a0', 1, 0.5),
    circ(sx, sy, 9, '#ff7a2a', 'opacity=".55" filter="url(#glow)"'), path(flame(sx, sy + 2, 4, 9, 1), 'url(#fire)'), path(sparkle(sx, sy - 1, 7), '#fff6c4'),
    ...Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i - 4) * 0.35, l = between(R, 6, 14); return stroke(`M${r1(sx + Math.cos(a) * 3)} ${r1(sy + Math.sin(a) * 3)}l${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l)}`, 0.6, i % 2 ? '#ffd04a' : '#ff8a2a'); }).join(''),
    specks(R, 18, 100, 10, 160, 60, '#ffb04a', 0.3, 1), specks(R, 16, 10, 10, 190, 100, '#d8a0ff', 0.3, 0.9, 0.6),
  ]);
}

/** BR artifact 3: a jagged demon-iron greatsword with horned guard driven point-down into a smith's anvil, red runes burning along the blade and a violet gem in its pommel as blood drips down the anvil. */
export function abr3() {
  const R = rng(98303);
  const anvil = 'M62 94h76q-4 6 -16 8h-8v8l8 6v6H78v-6l8 -6v-8h-8q-12 -2 -16 -8Z' + 'M62 94q-18 0 -28 3q12 3 28 5Z' + 'M138 94h8v6h-8Z';
  const sword = blade(100, 44, 90, 54, 11, 1) + 'M97.6 44h4.8v-17h-4.8Z' + [-1, 1].map((d) => taper([[100, 45, 5], [100 + d * 12, 44, 4], [100 + d * 20, 36, 3], [100 + d * 21, 28, 1.6], [100 + d * 18, 24, 0.5]])).join('') + blobPath(100, 24, 4.4) + 'M100 15l2.4 6h-4.8Z';
  return svg(defsBR([[0, '#0a0410'], [0.45, '#3e0c2e'], [1, '#d0481a']]), [
    rect('url(#sky)'), pool('v', 100, 30, 60, '#a03ae0', 0.55), pool('f', 100, 120, 90, '#ff5a1a', 0.55),
    path(cloud(30, 20, 24) + cloud(170, 26, 22), '#3a0e30', 'opacity=".8" filter="url(#smoke)"'),
    path(flames(R, 14, -6, 50, 124, 10, 26, 6, 12) + flames(R, 14, 150, 206, 124, 10, 26, 6, 12), 'url(#fire)', 'opacity=".75"'),
    ground(122, '#1a0608'),
    lit([path(anvil, SIL), path(sword, SIL)]),
    ...[52, 60, 68, 76, 84].map((y, i) => glowStroke(i % 2 ? `M98 ${y}l2 -3 2 3-2 3Z` : `M100 ${y - 3}v6M98 ${y - 1}l4 2`, 0.6, '#ff3a1a', '#ffd0a0')).join(''),
    trim('M95 46V90', '#ffb0a0', 0.6, 0.6),
    gem(100, 24, 2.4, '#c86aff'),
    stroke('M96 27v15M104 27v15', 0.5, '#8a2a3a', 'opacity=".8"'), stroke('M97.6 30l4.8 2M97.6 34l4.8 2M97.6 38l4.8 2', 0.5, '#ffb0a0', 'opacity=".5"'),
    path('M96 94q-1 4 0 9q1.2 2.2 2 0q0.6 -5 0 -9ZM108 96q-1 3 0 6q1 2 1.8 0q.4 -3 0 -6ZM120 100q-1 4 0 10q1.2 2.2 2 0q.6 -5 0 -10Z', '#c8142a'),
    circ(100, 94, 8, '#ff5a1a', 'opacity=".6" filter="url(#glow)"'),
    ...Array.from({ length: 10 }, () => { const a = between(R, -2.8, -0.3), l = between(R, 4, 10); return stroke(`M100 92l${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l)}`, 0.6, '#ffd04a'); }).join(''),
    specks(R, 24, 0, 0, 200, 120, '#ffb04a', 0.3, 1), specks(R, 12, 60, 0, 140, 60, '#e0b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** BR artifact 4: a blood forge built as a bony horned demon skull with angular brows, sharp cheekbones and violet-burning eye sockets, the forge fire roaring in its fanged open jaw, while a crucible hanging on a glowing chain pours blood into a sword mold on an anvil. */
export function abr4() {
  const R = rng(98304);
  const upper = 'M56 92L50 85L42 80L48 71L42 57Q40 32 72 22Q104 32 102 57L96 71L102 80L94 85L88 92Z';
  const jaw = 'M44 95L52 122H92L100 95L93 97L88 112H56L51 97Z';
  const hornsD = [-1, 1].map((d) => taper([[72 + d * 18, 34, 13], [72 + d * 34, 30, 11], [72 + d * 44, 18, 7.5], [72 + d * 42, 8, 4], [72 + d * 35, 3, 0.8]])).join('');
  const fangs = 'M57 91h4l-2 12ZM84 91h4l-1.6 12ZM63 91h4l-2 6.5ZM69 91h3l-1.5 5.5ZM73 91h3l-1.5 5.5ZM78 91h4l-2 6.5Z' + 'M57 113h4l-2 -10ZM84 113h4l-2.2 -10ZM64 113h4l-2 -6ZM70 113h4l-2 -5ZM77 113h4l-2 -6Z';
  const anvil = 'M128 100h46q-3 5 -12 6h-6v6l6 5v5h-26v-5l6 -5v-6h-6q-9 -1 -12 -6Z';
  const crucible = `<g transform="rotate(-34 160 56)">${path('M150 48h20l-3 16h-14Z', SIL)}${path('M148 46h24v3h-24Z', SIL)}</g>`;
  const links = chain(160, 6, 161, 26, 160, 46, 8, 2.4);
  const eyeL = 'M50 59L67 63L65 74L54 71Z', eyeR = 'M94 59L77 63L79 74L90 71Z';
  return svg(defsBR(), [
    rect('url(#sky)'), pool('v', 72, 50, 70, '#9a3ad8', 0.5), pool('f', 120, 110, 90, '#ff5a1a', 0.45),
    path(cloud(150, 20, 24) + cloud(186, 12, 16), '#5a2a6a', 'opacity=".6" filter="url(#smoke)"'),
    ground(122, '#1a0608'),
    specks(R, 26, 100, 0, 200, 120, '#ffb04a', 0.3, 1), specks(R, 12, 30, 10, 120, 60, '#e0b0ff', 0.3, 0.9, 0.7),
    stroke('M118 6H198', 3, '#0b0a0c'), trim('M118 4.6H198', '#ff9a7a', 0.7, 0.8),
    lit([path(hornsD, SIL), path(upper, SIL), path(jaw, SIL), path(anvil, SIL), crucible, stroke('M160 46L150 46M160 46L170 46', 1, SIL)]),
    `<g filter="url(#glow)" opacity=".7">${links.replaceAll(SIL, '#ff7a4a')}</g>`, links.replaceAll(SIL, '#ffc0a0'),
    path('M55 92H89V112H55Z', '#3a0806'), `<clipPath id="maw"><path d="M55 92H89V112H55Z"/></clipPath><g clip-path="url(#maw)">${path(flames(R, 10, 57, 87, 113, 12, 24, 5, 9), 'url(#fire)')}</g>`,
    circ(72, 102, 16, '#ff7a2a', 'opacity=".55" filter="url(#glow)"'),
    lit([path(fangs, SIL)]),
    path(eyeL + eyeR, '#12040e'), `<g filter="url(#glow)" opacity=".8">${path(eyeL + eyeR, '#b04aff')}</g>`,
    `<ellipse cx="59" cy="67" rx="3.6" ry="3" fill="#d880ff"/><ellipse cx="85" cy="67" rx="3.6" ry="3" fill="#d880ff"/>`, circ(59, 67, 1.2, '#fff'), circ(85, 67, 1.2, '#fff'),
    trim('M42 56L67 61L72 67L77 61L102 56', '#ff9a7a', 1.3, 0.9), trim('M46 52L66 57M98 52L78 57', '#c86aff', 0.7, 0.6),
    trim('M48 72L55 72M96 72L89 72M43 80L54 85M101 80L90 85', '#ff9a7a', 0.9, 0.8),
    path('M72 75L67.5 84L72 86.5L76.5 84Z', '#12040e'), path('M72 75L67.5 84L72 86.5L76.5 84Z', '#ff3a2a', 'opacity=".35" filter="url(#glow)"'), stroke('M72 76V86', 0.6, '#5a1a2a'),
    trim('M60 34Q72 28 84 34M72 24V40', '#8a3a4a', 0.6, 0.7),
    glowStroke('M151 62Q148 72 148 84Q147 94 146 100', 1.6, '#ff2a2a', '#ff8a7a'),
    path('M134 100.5h30v2.6h-30Z', '#ff3a2a'), path('M134 100h30v3h-30Z', '#ff3a2a', 'filter="url(#glow)" opacity=".8"'), path('M162 99l4 2.6 -4 2.6Z', '#ff6a4a'),
    ...Array.from({ length: 8 }, () => { const a = between(R, -2.9, -0.2), l = between(R, 3, 8); return stroke(`M146 100l${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l)}`, 0.6, '#ff8a5a'); }).join(''),
  ]);
}

/** BR artifact 6: a huge hellfire war machine on spiked iron wheels, a horned demon-skull ram at its prow and a catapult arm flinging a burning skull, as violet smoke pours from its stack over tiny soldiers below. */
export function abr6() {
  const R = rng(98306);
  const hull = 'M26 70h126l18 12v18l-14 6H34l-10 -8Z' + 'M40 70l8 -12h70l8 12Z' + 'M120 58V30h10v28Z' + 'M117 30h16v-4h-16Z';
  const spikesD = Array.from({ length: 10 }, (_, i) => `M${30 + i * 12} 70l4 -6 4 6Z`).join('');
  const wheel = (x, y, rr) => stroke(ringD(x, y, rr - 2), 4.4, SIL) + solid(spokesD(x, y, 2, rr - 2, 6).split('M').filter(Boolean).map((s) => { const [a, b] = s.split('L').map((p) => p.split(' ').map(Number)); return taper([[a[0], a[1], 3], [b[0], b[1], 2.4]]); }).join('') + blobPath(x, y, 4) + Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return `M${r1(x + c * rr - s * 2)} ${r1(y + s * rr + c * 2)}L${r1(x + c * (rr + 5))} ${r1(y + s * (rr + 5))}L${r1(x + c * rr + s * 2)} ${r1(y + s * rr - c * 2)}Z`; }).join(''));
  const ram = skullD(176, 82, 2) + [-1, 1].map((d) => taper([[176 + d * 8, 78, 4], [176 + d * 14, 72, 3], [176 + d * 14, 62, 1.6], [176 + d * 10, 58, 0.5]])).join('');
  const arm = taper([[90, 58, 5], [64, 34, 4], [46, 20, 3.4]]) + 'M38 12h14l-2 10h-10Z' + 'M84 58h14l-7 -8Z';
  return svg(defsBR([[0, '#0a0410'], [0.45, '#3a0c30'], [0.85, '#8a2a1a'], [1, '#e0601a']]), [
    rect('url(#sky)'), pool('v', 120, 20, 70, '#9a3ad8', 0.5), pool('f', 100, 110, 110, '#ff5a1a', 0.5),
    path(cloud(126, 14, 22) + cloud(150, 6, 18) + cloud(104, 4, 14), '#6a2a8a', 'opacity=".65" filter="url(#smoke)"'),
    ridge(R, 106, 3, 6, '#3a0e1a'), ground(120, '#160608'),
    path(flames(R, 12, -6, 206, 124, 4, 12, 4, 8), 'url(#fire)', 'opacity=".6"'),
    lit([path(arm, SIL), path(hull + spikesD, SIL), path(ram, SIL), wheel(54, 106, 16), wheel(128, 106, 16)]),
    circ(45, 8, 12, '#ff7a2a', 'opacity=".6" filter="url(#glow)"'), path(flames(R, 5, 38, 52, 12, 6, 14, 4, 6), 'url(#fire)'), path(skullD(45, 8, 0.8), '#3a1010'), sockets(45, 8, 0.8, '#ffd04a'),
    path('M60 84h24v10H60ZM96 84h24v10H96Z', 'url(#fire)'), path('M60 84h24v10H60ZM96 84h24v10H96Z', '#b04aff', 'opacity=".35"'), stroke('M66 84v10M72 84v10M78 84v10M102 84v10M108 84v10M114 84v10', 1.2, SIL),
    sockets(176, 82, 2, '#ff5a2a'), circ(171.2, 83, 3.4, '#ff5a2a', 'opacity=".6" filter="url(#glow)"'), circ(180.8, 83, 3.4, '#ff5a2a', 'opacity=".6" filter="url(#glow)"'),
    trim('M26 76h130M34 100h118', '#ff8a5a', 0.7, 0.5), rivets(Array.from({ length: 12 }, (_, i) => [32 + i * 11, 79]), '#ff8a5a', 0.8),
    gem(54, 106, 2, '#c86aff'), gem(128, 106, 2, '#c86aff'), circ(125, 22, 6, '#c86aff', 'opacity=".5" filter="url(#glow)"'),
    lit([soldiers([[184, 124, 9, -1], [192, 125, 8, -1], [176, 126, 8, -1], [12, 125, 8, 1]])]),
    specks(R, 30, 0, 0, 200, 120, '#ffb04a', 0.3, 1), specks(R, 14, 90, 0, 170, 40, '#e0b0ff', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ red-green */

/** RG artifact 2: a hunter's charm of beast claws on a leather cord hanging from a jungle branch, a big teardrop of molten amber glowing orange at its center with a green leaf caught inside. */
export function arg2() {
  const R = rng(98402);
  const branch = taper([[-6, 16, 8], [60, 14, 6], [140, 12, 5], [206, 8, 4]]) + taper([[150, 12, 3], [170, 22, 2], [178, 30, 1]]);
  const cordL = 'M70 15Q76 50 96 70', cordR = 'M130 13Q124 50 104 70';
  const clawAt = (t, side) => { const x0 = side < 0 ? 70 : 130, y0 = side < 0 ? 15 : 13, cx = side < 0 ? 76 : 124, x1 = side < 0 ? 96 : 104, y1 = 70; const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * 50 + t * t * y1; return `M${r1(x - 1.6)} ${r1(y)}Q${r1(x - 1.4)} ${r1(y + 6)} ${r1(x + side * -3)} ${r1(y + 10)}Q${r1(x + 1)} ${r1(y + 5)} ${r1(x + 1.6)} ${r1(y)}Z`; };
  const claws = [0.3, 0.5, 0.7].map((t) => clawAt(t, -1) + clawAt(t, 1)).join('');
  const amber = 'M100 76Q88 92 88 102Q88 114 100 114Q112 114 112 102Q112 92 100 76Z';
  return svg(defsRG([[0, '#0a2a12'], [0.5, '#3a6a1e'], [0.85, '#c8701e'], [1, '#f0902a']]), [
    rect('url(#sky)'), volcano(150, 120, 60, 40, '#3a2a14'), pool('lava', 150, 80, 30, '#ff6a1a', 0.7), path(flames(R, 4, 144, 156, 82, 6, 12, 3, 5), 'url(#fire)'),
    path(cloud(152, 64, 18), '#5a3a1a', 'opacity=".6" filter="url(#smoke)"'),
    ...[[14, 140, 70, -1.3, 0.12], [40, 140, 60, -1.7, 0.1], [178, 140, 66, -1.6, -0.1], [196, 140, 54, -1.9, -0.12], [60, 142, 40, -1.2, 0.14]].map(([x, y, l, a, b]) => path(frond(x, y, l, a, b), '#1a3a14')).join(''),
    pool('amb', 100, 98, 40, '#ff9a2a', 0.65),
    lit([path(branch, SIL), stroke(cordL + cordR, 1.4, SIL), path(claws, SIL), path('M94 70h12l-2 8h-8Z', SIL)]),
    path(moss(R, 40, 15, 10, 10, true) + moss(R, 170, 12, 8, 8, true), '#4ab83a', `stroke="${SIL}" stroke-width=".3"`),
    path(claws, '#e8d8b0', 'opacity=".25"'),
    path(amber, '#ffb03a', 'filter="url(#glow)" opacity=".8"'), path(amber, '#e8781a', `stroke="${SIL}" stroke-width="1.2"`), `<ellipse cx="100" cy="102" rx="8" ry="9" fill="#ffd060" opacity=".8" filter="url(#soft)"/>`,
    path(leaf(96, 108, 12, -1.1), '#3a8a1a', `stroke="#1a4a0a" stroke-width=".5"`), stroke('M96 108l5 -9', 0.5, '#1a4a0a'),
    path('M93 90q2 -6 5 -9', 'none', 'stroke="#fff6d0" stroke-width="1.4" stroke-linecap="round" opacity=".8"'),
    rivets([[97, 74], [103, 74]], '#ffd080', 0.7),
    specks(R, 24, 20, 20, 180, 130, '#ffd04a', 0.3, 1.1), specks(R, 14, 0, 40, 200, 130, '#b8ff7a', 0.3, 0.9, 0.7),
  ]);
}

/** RG artifact 3: a beast-bone war axe, a huge jagged tusk blade lashed to a femur haft with leather, feathers and a molten-amber stone, planted in a jungle rock under a smoking volcano. */
export function arg3() {
  const R = rng(98403);
  const haft = taper([[104, 104, 6], [102, 70, 5], [100, 34, 5.4]]) + blobPath(97.6, 32, 3.4) + blobPath(102.6, 32, 3.4) + blobPath(101.6, 106, 3.6) + blobPath(106.4, 106, 3.6);
  const bladeD = smooth([[100, 38], [84, 30], [66, 26], [56, 34], [52, 48], [56, 62], [66, 70], [82, 66], [100, 58]]);
  const tusk = taper([[103, 44, 5], [116, 38, 4], [126, 30, 2.6], [130, 22, 0.6]]);
  const rock = smooth([[64, 126], [70, 112], [86, 104], [118, 104], [134, 112], [140, 126]]);
  const notches = Array.from({ length: 6 }, (_, i) => { const a = Math.PI * 0.62 + (i / 5) * Math.PI * 0.72, x = 76 + Math.cos(a) * 24, y = 48 + Math.sin(a) * 22; return `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * 4 - Math.sin(a) * 2)} ${r1(Math.sin(a) * 4 + Math.cos(a) * 2)}l${r1(Math.sin(a) * 4)} ${r1(-Math.cos(a) * 4)}Z`; }).join('');
  return svg(defsRG(), [
    rect('url(#sky)'), volcano(160, 108, 56, 46, '#3a2a14'), path(flames(R, 4, 154, 166, 64, 6, 14, 3, 5), 'url(#fire)'), pool('lava', 160, 62, 26, '#ff6a1a', 0.75),
    path(cloud(150, 40, 20) + cloud(172, 30, 14), '#4a2a1a', 'opacity=".7" filter="url(#smoke)"'),
    glowStroke('M156 66l-6 18-4 20M164 66l4 16 2 24', 1.4, '#ff6a1a', '#ffc04a'),
    ...[[8, 126, 70, -1.3, 0.12], [30, 128, 56, -1.6, 0.1], [192, 126, 60, -1.8, -0.12], [176, 130, 44, -1.4, -0.1]].map(([x, y, l, a, b]) => path(frond(x, y, l, a, b), '#16341a')).join(''),
    ground(120, '#141c0e'), pool('m', 100, 112, 60, '#7ad83a', 0.35),
    lit([path(rock, SIL), path(tusk, SIL), path(bladeD + notches, SIL), path(haft, SIL)]),
    trim('M99 40Q84 32 68 29Q57 36 55 48Q57 60 68 67Q84 64 99 56', '#f0e0b8', 1, 0.7),
    stroke('M96 44l8 -2M96 48l8 -2M96 52l8 -2M96 56l8 -2', 1.2, '#a8602a'),
    gem(100, 61, 3, '#ff9a2a'),
    path(leaf(94, 64, 10, 1.9) + leaf(96, 64, 12, 1.6) + leaf(98, 64, 10, 1.3), '#5ac83a', `stroke="${SIL}" stroke-width=".4"`), stroke('M94 64q-2 10 -2 16M97 64q0 8 0 12', 0.6, '#a8602a'),
    path(moss(R, 102, 104, 30, 16), '#4ab83a', `stroke="${SIL}" stroke-width=".3"`),
    specks(R, 28, 0, 0, 200, 110, '#ffd04a', 0.3, 1.1), specks(R, 14, 0, 60, 200, 130, '#b8ff7a', 0.3, 0.9, 0.7),
  ]);
}

/** RG artifact 5: a towering volcanic totem pole of stacked carved beast faces with spread wings at its crown, lava glowing in its eyes and mouths and green vines winding up it, a volcano erupting behind and tiny hunters at its foot. */
export function arg5() {
  const R = rng(98405);
  const pole = 'M84 124V44h32v80Z' + 'M80 92h40v6H80ZM80 64h40v6H80Z' + 'M78 124h44v-4H78Z';
  const top = smooth([[84, 46], [84, 34], [90, 24], [100, 20], [110, 24], [116, 34], [116, 46]]) + 'M100 8l4 14h-8Z';
  const wings = [-1, 1].map((d) => `M${100 + d * 14} 42L${100 + d * 40} 30L${100 + d * 60} 18L${100 + d * 56} 28L${100 + d * 62} 30L${100 + d * 54} 38L${100 + d * 58} 42L${100 + d * 46} 46L${100 + d * 48} 50L${100 + d * 14} 52Z`).join('');
  const ears = [-1, 1].map((d) => `M${100 + d * 16} 72l${d * 6} -6v12Z`).join('') + [-1, 1].map((d) => `M${100 + d * 16} 100l${d * 7} 2l${-d * 7} 8Z`).join('');
  const faceGlow = (y, w, h, mouth) => `<ellipse cx="${100 - w}" cy="${y}" rx="3.6" ry="2.6" fill="#ff8a2a"/><ellipse cx="${100 + w}" cy="${y}" rx="3.6" ry="2.6" fill="#ff8a2a"/>` + path(mouth, 'url(#fire)') + circ(100 - w, y, 6, '#ff6a1a', 'opacity=".6" filter="url(#glow)"') + circ(100 + w, y, 6, '#ff6a1a', 'opacity=".6" filter="url(#glow)"');
  return svg(defsRG([[0, '#0a1a0e'], [0.45, '#3a4a1a'], [0.8, '#c0581a'], [1, '#f0902a']]), [
    rect('url(#sky)'), volcano(160, 112, 70, 60, '#2e1e12'), volcano(30, 112, 50, 34, '#24180e'),
    path(cloud(160, 30, 30) + cloud(186, 22, 20) + cloud(138, 22, 16), '#3a1e14', 'opacity=".75" filter="url(#smoke)"'),
    pool('erupt', 160, 52, 40, '#ff6a1a', 0.75), path(flames(R, 7, 150, 172, 54, 10, 26, 4, 7), 'url(#fire)'),
    glowStroke('M152 56l-8 22-6 30M168 56l6 20 8 32', 1.6, '#ff5a1a', '#ffc04a'), specks(R, 16, 140, 8, 182, 50, '#ffd04a', 0.5, 1.4),
    ...[[6, 126, 54, -1.4, 0.12], [196, 126, 50, -1.7, -0.12], [28, 128, 40, -1.6, 0.1]].map(([x, y, l, a, b]) => path(frond(x, y, l, a, b), '#16341a')).join(''),
    ground(122, '#141c0e'), pool('m', 100, 120, 60, '#7ad83a', 0.4),
    lit([path(wings, SIL), path(pole + top + ears, SIL)]),
    faceGlow(36, 6, 0, 'M94 42h12l-2 3h-8Z'), faceGlow(78, 7, 0, 'M90 84h20l-3 6h-14Z'), faceGlow(106, 7, 0, 'M92 112h16l-2 5h-12Z'),
    path('M90 84l2 3 2 -3 2 3 2 -3 2 3 2 -3 2 3 2 -3 2 3 2 -3Z', SIL), path('M92 112l2 3 2 -3 2 3 2 -3 2 3 2 -3 2 3 2 -3Z', SIL),
    trim('M84 70h32M84 98h32M84 92h32M84 64h32', '#ffb060', 0.6, 0.5), trim('M100 72V76M100 100v4', '#ffb060', 1, 0.6),
    stroke('M86 124Q80 112 90 104Q112 96 110 86Q106 76 88 72Q80 66 90 58', 1.6, '#3a8a1a'), path(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return leaf(86 + Math.sin(t * 9) * 12, 120 - t * 64, 4, i % 2 ? -0.4 : Math.PI + 0.4); }).join(''), '#6ad83a', `stroke="${SIL}" stroke-width=".3"`),
    lit([soldiers([[58, 124, 10, 1], [66, 125, 9, 1], [136, 124, 10, -1]])]),
    specks(R, 20, 0, 0, 200, 120, '#ffd04a', 0.3, 1), specks(R, 14, 0, 70, 200, 130, '#b8ff7a', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ blue-black */

/** UB artifact 2: a drowned barnacled crown resting on a skull half-sunk in the sea floor, its violet gems glowing and wisps of violet mist rising through blue shafts of light among kelp and fish. */
export function aub2() {
  const R = rng(98502);
  const cx = 100;
  const crown = `M${cx - 20} 84h40v-10l-5 -16-6 10-9 -20-9 20-6 -10-5 16Z`;
  const sand = 'M-6 112Q60 102 100 106Q150 110 206 102V146H-6Z';
  return svg(defsUB([[0, '#2a5a9a'], [0.45, '#1a2a6a'], [1, '#0a0a24']]), [
    rect('url(#sky)'),
    beam(60, -4, 80, 120, 6, 18, '#8ac8ff', 0.18), beam(120, -4, 110, 120, 5, 14, '#8ac8ff', 0.15), beam(160, -4, 150, 120, 4, 12, '#8ac8ff', 0.12),
    pool('v', cx, 84, 50, '#a04ae0', 0.5),
    ...[[16, 112, 70, 6], [30, 112, 50, -5], [176, 106, 76, -7], [190, 106, 56, 6], [160, 108, 40, 5]].map(([x, y, h, s]) => path(kelp(x, y, h, s, 4), '#10204a')).join(''),
    fish(150, 40, 0.8, -1, '#18306a'), fish(40, 52, 0.6, 1, '#18306a'),
    path(sand, '#141838'),
    skullG(cx, 90, 2.6, '#a8b0c8', '#c86aff'),
    lit([path(crown, SIL), path('M30 112q6 -10 14 -2q6 -8 10 2Z' + 'M150 106q8 -12 16 0Z', SIL)]),
    trim(`M${cx - 20} 79h40M${cx - 20} 74h40`, '#cfc4ff', 0.7, 0.7),
    gem(cx, 77, 2.2, '#c86aff'), gem(cx - 11, 77, 1.5, '#8ac8ff'), gem(cx + 11, 77, 1.5, '#8ac8ff'), gem(cx, 56, 1.3, '#c86aff'),
    rivets([[cx - 16, 70], [cx + 15, 69], [cx - 6, 82], [cx + 7, 82], [cx - 12, 100], [cx + 13, 96], [cx + 4, 64]], '#5a6a8a', 1.3),
    path(cloud(cx - 4, 44, 10) + cloud(cx + 8, 32, 8), '#c86aff', 'opacity=".35" filter="url(#smoke)"'),
    stroke(`M${cx - 4} 52q-4 -8 2 -14q5 -6 -1 -12M${cx + 5} 52q4 -10 -2 -16`, 1, '#d8a0ff', 'opacity=".5"'),
    bubbles(R, 14, 60, 10, 140, 80, '#bfe8ff'), specks(R, 30, 0, 0, 200, 110, '#bfe8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB artifact 3: a nightmare mirror in a thorned black frame standing in a drowned hall, a huge violet eye staring out of its blue glass while shadow tentacles curl from its base. */
export function aub3() {
  const R = rng(98503);
  const cx = 100, cy = 58, rx = 22, ry = 32;
  const frame = `M${cx - rx - 6} ${cy}a${rx + 6} ${ry + 6} 0 1 0 ${2 * rx + 12} 0a${rx + 6} ${ry + 6} 0 1 0 ${-2 * rx - 12} 0Z`;
  const thorns = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const x = cx + c * (rx + 5), y = cy + s * (ry + 5); return `M${r1(x - s * 2.4)} ${r1(y + c * 2.4)}L${r1(cx + c * (rx + 13))} ${r1(cy + s * (ry + 12))}L${r1(x + s * 2.4)} ${r1(y - c * 2.4)}Z`; }).join('');
  const stand = `M${cx - 4} ${cy + ry + 4}h8l2 14h-12Z` + taper([[cx, cy + ry + 16, 6], [cx - 14, cy + ry + 24, 4], [cx - 18, 122, 3]]) + taper([[cx, cy + ry + 16, 6], [cx + 14, cy + ry + 24, 4], [cx + 18, 122, 3]]);
  const tent = taper([[cx - 6, 112, 5], [cx - 24, 116, 4], [cx - 38, 108, 3], [cx - 40, 98, 2], [cx - 34, 94, 0.8]]) + taper([[cx + 6, 112, 5], [cx + 26, 118, 4], [cx + 42, 112, 3], [cx + 46, 100, 2], [cx + 40, 96, 0.8]]) + taper([[cx + 2, 114, 3.6], [cx + 12, 124, 3], [cx + 26, 126, 1.6], [cx + 30, 122, 0.6]]);
  const arch = 'M6 124V40a20 20 0 0 1 40 0V124H38V42a12 12 0 0 0 -24 0V124ZM154 124V40a20 20 0 0 1 40 0V124H186V42a12 12 0 0 0 -24 0V124Z';
  return svg(defsUB([[0, '#06081e'], [0.5, '#1a2a6a'], [1, '#2a5a9a']], [`<radialGradient id="glass" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#3a6ac8"/><stop offset=".7" stop-color="#1a1a5a"/><stop offset="1" stop-color="#0a0a28"/></radialGradient>`]),
    [
    rect('url(#sky)'), path(arch, '#141a40'), pool('w1', 30, 70, 40, '#4a8ad8', 0.4), pool('w2', 170, 70, 40, '#4a8ad8', 0.4),
    ground(122, '#0c1030'), stroke('M10 128q10 -2 20 0M60 130q12 -2 24 0M130 128q10 -2 20 0M170 132q10 -2 20 0', 0.7, '#8ac8ff', 'opacity=".6"'),
    pool('v', cx, cy, 70, '#a04ae0', 0.55),
    lit([path(tent, SIL), path(stand, SIL), path(thorns, SIL), `<path d="${frame}" fill="${SIL}"/>`]),
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#glass)"/>`,
    path(`M${cx - 17} ${cy}Q${cx} ${cy - 14} ${cx + 17} ${cy}Q${cx} ${cy + 14} ${cx - 17} ${cy}Z`, '#e8d8ff', 'opacity=".9"'),
    circ(cx, cy, 7.4, '#a04ae0'), circ(cx, cy, 10, '#c86aff', 'opacity=".5" filter="url(#glow)"'), `<ellipse cx="${cx}" cy="${cy}" rx="1.8" ry="6" fill="#06020c"/>`, circ(cx + 2.6, cy - 2.6, 1.4, '#ffffff'),
    stroke(`M${cx - 17} ${cy}Q${cx} ${cy - 14} ${cx + 17} ${cy}`, 1.4, SIL), stroke(`M${cx - 12} ${cy - 8}l-2 -4M${cx - 4} ${cy - 11}l-1 -4M${cx + 4} ${cy - 11}l1 -4M${cx + 12} ${cy - 8}l2 -4`, 0.8, SIL),
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#bfe0ff" stroke-width=".8" opacity=".7"/>`, path(`M${cx - 14} ${cy - 22}q6 -6 14 -8`, 'none', 'stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".5"'),
    gem(cx, cy - ry - 6, 1.8, '#c86aff'), gem(cx, cy + ry + 6, 1.6, '#8ac8ff'),
    bubbles(R, 12, 20, 20, 180, 110, '#bfe8ff'), specks(R, 24, 0, 0, 200, 120, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB artifact 4: a mind cage of curved iron bars on a pedestal, a glowing violet brain trapped inside crackling with blue lightning while ghostly thoughts slip out between the bars. */
export function aub4() {
  const R = rng(98504);
  const cx = 100, cy = 60, r = 30;
  const bars = ringD(cx, cy, r) + ringD(cx, cy, r - 2.6);
  const meridians = [0.75, 0.42].map((k) => `<ellipse cx="${cx}" cy="${cy}" rx="${r1(r * k)}" ry="${r}" fill="none" stroke="${SIL}" stroke-width="2.2"/>`).join('') + stroke(`M${cx} ${cy - r}V${cy + r}M${cx - r} ${cy}H${cx + r}`, 2.2, SIL);
  const ped = `M${cx - 8} ${cy + r - 2}h16l-2 8h-12Z` + `M${cx - 5} ${cy + r + 6}h10l3 18h-16Z` + `M${cx - 16} ${cy + r + 24}h32l4 8h-40Z`;
  const hook = `M${cx - 5} ${cy - r - 2}h10v-4h-10Z` + ringD(cx, cy - r - 9, 4) + ringD(cx, cy - r - 9, 2.4);
  const brain = smooth([[cx - 18, cy + 6], [cx - 20, cy - 4], [cx - 14, cy - 14], [cx - 4, cy - 17], [cx + 6, cy - 17], [cx + 16, cy - 12], [cx + 20, cy - 2], [cx + 16, cy + 8], [cx + 6, cy + 10], [cx - 8, cy + 11]]);
  return svg(defsUB(), [
    rect('url(#sky)'), pool('b', cx, cy, 80, '#4a7ad8', 0.45), specks(R, 30, 0, 0, 200, 90, '#bfe0ff', 0.3, 1, 0.6),
    ground(124, '#0c1030'), path('M-6 124H206', 'none', 'stroke="#6a8ad8" stroke-opacity=".5"'),
    stroke(`M${cx} -4V${cy - r - 13}`, 1.6, '#0a0c22'),
    circ(cx, cy - 2, 26, '#b04aff', 'opacity=".5" filter="url(#glow)"'),
    path(brain, '#a85ad8', 'stroke="#e8c0ff" stroke-width=".8"'),
    stroke(`M${cx} ${cy - 16}q-2 6 1 12q-2 6 0 14M${cx - 14} ${cy - 8}q6 -2 8 3q4 -4 8 1M${cx - 16} ${cy + 2}q5 -3 9 1q3 3 7 0M${cx + 4} ${cy - 10}q5 -3 10 2M${cx + 6} ${cy}q5 -4 10 0M${cx - 8} ${cy - 14}q2 4 6 3M${cx + 4} ${cy + 6}q4 -2 8 1`, 0.8, '#5a1a7a'),
    zap(bolt(cx + 18, cy - 4, cx + r - 1, cy - 12, 98541, 4, 3), 0.8, '#6ac8ff', '#e8f8ff'), zap(bolt(cx - 18, cy + 2, cx - r + 1, cy + 10, 98542, 4, 3), 0.8, '#6ac8ff', '#e8f8ff'), zap(bolt(cx - 4, cy + 10, cx - 6, cy + r - 1, 98543, 4, 3), 0.8, '#6ac8ff', '#e8f8ff'),
    lit([`<path d="${bars}" fill="${SIL}" fill-rule="evenodd"/>`, meridians, path(ped, SIL), `<path d="${hook}" fill="${SIL}" fill-rule="evenodd"/>`]),
    rivets([[cx, cy - r + 1], [cx, cy + r - 1], [cx - r + 1, cy], [cx + r - 1, cy]], '#8ac8ff', 1.2), gem(cx, cy + r + 4, 1.8, '#8ac8ff'),
    ghost(cx + 40, cy - 30, 0.6, 30, '#d8c0ff', 0.6), ghost(cx - 42, cy - 22, 0.55, -30, '#d8c0ff', 0.55), ghost(cx + 46, cy + 8, 0.45, 50, '#bfe0ff', 0.5),
    stroke(`M${cx + 22} ${cy - 18}q8 -4 12 -8M${cx - 24} ${cy - 14}q-8 -3 -12 -6`, 1, '#d8c0ff', 'opacity=".4"'),
    sparkles(R, 8, 50, 20, 150, 100, '#e8f0ff', 1.4),
  ]);
}

/** UB artifact 6: a great ghost-ship engine, a black hulled ship driven by a huge glowing paddle wheel and a smokestack pouring violet spirit smoke, tattered sails and ghostly crew under a cold blue moon on a dark sea. */
export function aub6() {
  const R = rng(98506);
  const hull = 'M14 78H176L188 66L192 70L178 94Q150 106 100 106Q46 106 26 96Z' + 'M14 78L8 64L20 68L26 78Z' + 'M30 78V68h34v10Z' + 'M140 78V70h30v8Z';
  const masts = 'M56 68V12h3v56ZM118 70V6h3v64Z' + 'M44 20h28v2H44ZM104 14h32v2h-32Z';
  const sails = 'M46 22Q60 30 70 22L72 40Q60 46 48 40L50 34L44 30Z' + 'M48 44Q60 50 70 44L68 62Q58 58 52 64L50 56Z' + 'M106 16Q120 24 134 16L132 36Q124 32 118 40Q110 34 106 38Z' + 'M108 42Q120 48 132 42L130 62Q120 56 110 62Z';
  const stack = 'M84 70V40h10v30ZM81 40h16v-4H81Z';
  const wx = 100, wy = 88, wr = 20;
  const wheel = ringD(wx, wy, wr) + ringD(wx, wy, wr - 3) + spokesD(wx, wy, 2, wr - 1, 8).split('M').filter(Boolean).map((s) => { const [a, b] = s.split('L').map((p) => p.split(' ').map(Number)); return taper([[a[0], a[1], 2], [b[0], b[1], 1.6]]); }).join('') + blobPath(wx, wy, 3.4) + Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a); return `M${r1(wx + c * wr - s * 2)} ${r1(wy + s * wr + c * 2)}L${r1(wx + c * (wr + 5) - s * 2)} ${r1(wy + s * (wr + 5) + c * 2)}L${r1(wx + c * (wr + 5) + s * 2)} ${r1(wy + s * (wr + 5) - c * 2)}L${r1(wx + c * wr + s * 2)} ${r1(wy + s * wr - c * 2)}Z`; }).join('');
  return svg(defsUB([[0, '#04061a'], [0.5, '#1a1a5a'], [1, '#3a5aa0']]), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 70, '#e8f0ff', 0.3, 0.9, 0.8), moon(168, 24, 9, '#d8ecff', 3),
    path(cloud(84, 20, 22) + cloud(64, 8, 18) + cloud(40, 0, 14), '#8a5ac8', 'opacity=".55" filter="url(#smoke)"'), path(cloud(88, 30, 10), '#d8b0ff', 'opacity=".5" filter="url(#soft)"'),
    path('M-6 96H206V146H-6Z', '#0e1a44'), pool('sea', wx, 100, 70, '#4a8ad8', 0.4),
    pool('v', wx, wy, 44, '#a04ae0', 0.6),
    lit([path(masts, SIL), path(stack, SIL), path(hull, SIL)]),
    path(sails, '#c8b8ff', 'opacity=".35"'), path(sails, '#bfe0ff', 'opacity=".25" filter="url(#glow)"'), stroke(sails, 0.6, '#d8c8ff', 'opacity=".7"'),
    `<g filter="url(#rim)"><path d="${wheel}" fill="${SIL}" fill-rule="evenodd"/></g>`,
    circ(wx, wy, wr - 4, '#c86aff', 'opacity=".35" filter="url(#glow)"'), gem(wx, wy, 2.4, '#c86aff'),
    ...[36, 48, 140, 152, 164].map((x) => `${circ(x, 86, 2, '#8ac8ff')}${circ(x, 86, 4, '#8ac8ff', 'opacity=".4" filter="url(#glow)"')}`).join(''),
    ghost(40, 62, 0.45, 0, '#d8c0ff', 0.7), ghost(150, 64, 0.45, 8, '#bfe0ff', 0.7), ghost(160, 62, 0.4, -6, '#d8c0ff', 0.6),
    path('M-6 104Q30 98 60 104T120 104T180 102T210 104V146H-6Z', '#0a1236'),
    stroke('M70 104q12 -6 24 -2M106 102q12 -4 24 2', 1.2, '#bfe0ff', 'opacity=".7"'), stroke('M10 116h30M60 122h40M130 118h50M30 130h40', 0.7, '#8ac8ff', 'opacity=".5"'),
    stroke('M150 110q20 -2 44 0', 1, '#bfe0ff', 'opacity=".5"'),
    specks(R, 16, 60, 60, 140, 110, '#e0c8ff', 0.4, 1.1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ blue-green */

/** UG artifact 2: a magnifying lens with a frame and handle grown from living coral, propped on a tide-pool rock and enlarging a glowing green sea-sprout beneath it as blue water glitters around. */
export function aug2() {
  const R = rng(98602);
  const lx = 92, ly = 62, lr = 22;
  const frameD = ringD(lx, ly, lr + 5) + ringD(lx, ly, lr);
  const handle = taper([[lx + 19, ly + 20, 6], [128, 92, 5.4], [146, 108, 5]]) + taper([[124, 88, 2.6], [132, 80, 2], [134, 74, 0.8]]) + taper([[134, 98, 2.6], [144, 94, 2], [150, 88, 0.8]]) + taper([[140, 104, 2.2], [146, 112, 1.6], [152, 112, 0.6]]) + taper([[lx - 22, ly - 14, 3], [lx - 30, ly - 22, 2], [lx - 30, ly - 30, 0.8]]) + taper([[lx + 12, ly - 24, 2.6], [lx + 16, ly - 32, 1.8], [lx + 22, ly - 34, 0.6]]);
  const rock = smooth([[40, 124], [52, 108], [92, 102], [150, 106], [170, 124]]);
  return svg(defsUG(), [
    rect('url(#sky)'), pool('s', 160, 30, 40, '#e8fff0', 0.6),
    path('M-6 84H206V146H-6Z', '#1e6a80'), stroke('M10 90h30M60 94h40M150 92h40M120 98h20', 0.7, '#d8f8ff', 'opacity=".6"'),
    path(cloud(40, 30, 22), '#d8fff0', 'opacity=".35" filter="url(#soft)"'),
    path('M-6 112Q40 104 70 116V146H-6ZM150 116Q180 106 206 110V146H150Z', '#0e3a40'),
    ...[[10, 116, 30, 3], [22, 118, 22, -3], [186, 112, 28, -3]].map(([x, y, h, s]) => path(kelp(x, y, h, s, 3), '#1a5a3a')).join(''),
    path(stemD(lx, 104, 14, 10) + leaf(lx, 96, 9, -2.4) + leaf(lx, 94, 9, -0.7), '#3aa84a'),
    pool('l', lx, ly, lr + 18, '#8affc8', 0.6),
    lit([path(rock, SIL), `<path d="${frameD}" fill="${SIL}" fill-rule="evenodd"/>`, path(handle, SIL)]),
    circ(lx, ly, lr, '#5ad8c8', 'opacity=".5"'),
    `<clipPath id="lens"><circle cx="${lx}" cy="${ly}" r="${lr}"/></clipPath><g clip-path="url(#lens)">${path(taper([[lx, ly + 30, 6], [lx, ly + 6, 4.4], [lx, ly - 4, 3]]), '#2a8a3a')}${path(leaf(lx, ly + 2, 22, -2.5) + leaf(lx, ly, 22, -0.65), '#6ae84a', 'stroke="#2a8a3a" stroke-width=".8"')}${stroke(`M${lx} ${ly + 2}l-14 -10M${lx} ${ly}l14 -10`, 0.8, '#2a8a3a')}${circ(lx, ly - 6, 4, '#c8ffa0', 'opacity=".9"')}</g>`,
    circ(lx, ly, lr + 8, '#8affc8', 'opacity=".25" filter="url(#glow)"'), path(`M${lx - 14} ${ly - 12}q6 -8 16 -9`, 'none', 'stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".8"'),
    trim(`M${lx - lr - 3} ${ly}A${lr + 3} ${lr + 3} 0 0 1 ${lx} ${ly - lr - 3}`, '#ff9a8a', 1, 0.55),
    ...[[lx - 25, ly + 6], [lx + 8, ly + 26], [lx + 26, ly - 6], [132, 96]].map(([x, y]) => circ(x, y, 1.2, '#ff9a8a')).join(''),
    gem(lx + 18, ly + 18, 1.8, '#5ae8ff'),
    stroke('M150 114q6 -4 12 0M48 112q6 -3 10 0', 1.4, '#3aa84a'), path(moss(R, 100, 104, 20, 10), '#3aa84a', `stroke="${SIL}" stroke-width=".3"`),
    sparkles(R, 10, 0, 84, 200, 110, '#f0ffff', 1.4), bubbles(R, 8, 60, 70, 140, 110, '#e0ffff'),
  ]);
}

/** UG artifact 3: a glass terrarium bell jar on a brass base holding a tiny living forest of pines with a waterfall and pond glowing inside, set on a sill before a blue rainy window. */
export function aug3() {
  const R = rng(98603);
  const cx = 100;
  const jar = `M${cx - 32} 104V60Q${cx - 32} 26 ${cx} 26Q${cx + 32} 26 ${cx + 32} 60V104Z`;
  const baseD = `M${cx - 38} 104h76l-2 8h-72Z` + `M${cx - 34} 112h68v6h-68Z` + `M${cx - 4} 26v-6h8v6Z` + ringD(cx, 16, 4) + `M${cx - 42} 118h84v4h-84Z`;
  const win = 'M20 6h160v84H20Z';
  return svg(defsUG([[0, '#0a1a2e'], [0.6, '#16404e'], [1, '#2a5a4a']]), [
    rect('url(#sky)'), path(win, '#3a7ab8'), path(win, '#8ad8ff', 'opacity=".25" filter="url(#smoke)"'),
    stroke('M100 6v84M20 48h160', 3, '#0a1a2e'), stroke(Array.from({ length: 24 }, () => { const x = between(R, 22, 178), y = between(R, 8, 80); return `M${r1(x)} ${r1(y)}l-1.4 6`; }).join(''), 0.5, '#d8f4ff', 'opacity=".6"'),
    path('M10 90h180v6H10Z', '#0a1a22'), ground(122, '#0c1a1a'),
    pool('j', cx, 74, 60, '#6affb0', 0.5),
    `<path d="${jar}" fill="#6ad8c8" opacity=".18"/>`,
    path(`M${cx - 30} 104V92Q${cx - 10} 84 ${cx + 30} 92V104Z`, '#2a5a2a'),
    path(`M${cx + 6} 104Q${cx + 4} 94 ${cx + 30} 92V104Z`, '#3a7ab8'),
    path(`M${cx + 10} 68h10v28h-10Z`, '#8ad8ff', 'opacity=".7"'), stroke(`M${cx + 12} 68v28M${cx + 15} 70v26M${cx + 18} 68v28`, 0.5, '#e8ffff', 'opacity=".9"'),
    path(`M${cx + 6} 68Q${cx + 14} 60 ${cx + 26} 66V72H${cx + 6}Z`, '#2a5a3a'),
    pine(cx - 18, 98, 30, '#2a8a3a') + pine(cx - 6, 96, 22, '#3aa84a') + pine(cx - 24, 100, 16, '#3aa84a') + pine(cx + 26, 70, 12, '#3aa84a'),
    specks(R, 14, cx - 26, 50, cx + 26, 100, '#c8ffa0', 0.3, 0.9),
    `<path d="${jar}" fill="none" stroke="#d4ffe8" stroke-width="1.4" opacity=".85"/>`, path(`M${cx - 24} 90V62Q${cx - 24} 38 ${cx - 6} 33`, 'none', 'stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".5"'),
    lit([path(baseD, SIL)]), trim(`M${cx - 36} 108h72`, '#d8b060', 0.8, 0.8), rivets([[cx - 26, 115], [cx - 13, 115], [cx, 115], [cx + 13, 115], [cx + 26, 115]], '#d8b060', 0.9), gem(cx, 108, 1.6, '#5ae8ff'),
    sparkles(R, 6, 60, 30, 140, 80, '#f0fff8', 1.3),
  ]);
}

/** UG artifact 4: a living-crystal growth engine, a brass tank of glowing blue water pumping through pipes into a great green crystal cluster sprouting vines and leaves, its gears turning on a mossy riverbank. */
export function aug4() {
  const R = rng(98604);
  const tank = 'M56 70h60v42H56Z' + 'M52 66h68v6H52ZM52 110h68v6H52Z' + 'M60 116h6v8h-6ZM106 116h6v8h-6Z';
  const pipes = taper([[116, 80, 5], [132, 80, 5], [136, 72, 5], [136, 58, 5]]) + taper([[86, 66, 5], [86, 56, 5]]) + 'M130 54h12v6h-12ZM80 52h12v6H80Z';
  const crystal = (x, y, w, h, a) => `<g transform="rotate(${a} ${x} ${y})"><path d="M${x - w / 2} ${y}V${y - h * 0.8}L${x} ${y - h}L${x + w / 2} ${y - h * 0.8}V${y}Z" fill="#5ae890" stroke="#d4ffe8" stroke-width=".6"/><path d="M${x} ${y}V${y - h}L${x + w / 2} ${y - h * 0.8}V${y}Z" fill="#2aa86a"/></g>`;
  const crystals = [[110, 54, 10, 30, -18], [124, 54, 14, 44, -4], [138, 54, 10, 34, 14], [150, 56, 8, 22, 30], [100, 56, 7, 18, -34]];
  const cbase = 'M98 50h56l-4 8H102Z';
  return svg(defsUG([[0, '#0a2a3e'], [0.5, '#1e5a70'], [1, '#6ac890']]), [
    rect('url(#sky)'), pool('s', 30, 24, 30, '#e8fff0', 0.6), ridge(R, 96, 4, 5, '#1a4a50'), ...[[176, 108, 40], [190, 110, 30], [16, 110, 34]].map(([x, y, h]) => pine(x, y, h, '#1a4a3a')).join(''),
    path('M-6 108H206V146H-6Z', '#2a6a8a'), stroke('M10 114h20M150 118h30M40 124h20', 0.7, '#d8f8ff', 'opacity=".6"'),
    path('M-6 124Q60 116 120 120Q170 122 206 118V146H-6Z', '#0e2a22'),
    pool('c', 126, 34, 54, '#6affb0', 0.6),
    lit([path(pipes, SIL), path(cbase, SIL), path(tank, SIL), gearS(44, 96, 10, 10, SIL), gearS(38, 78, 6, 8, SIL)]),
    path('M62 76h48v32H62Z', '#2a7ad8'), path('M62 86q12 -4 24 0t24 0V108H62Z', '#5ab8ff', 'opacity=".7"'), bubbles(R, 10, 64, 78, 108, 106, '#e8ffff'), circ(86, 92, 16, '#6ac8ff', 'opacity=".4" filter="url(#glow)"'),
    stroke('M62 76h48v32H62Z', 1.4, SIL), stroke('M74 76v32M98 76v32', 1, SIL),
    glowStroke('M120 80h10M136 76v-14', 1.2, '#5ac8ff', '#d8f8ff'),
    ...crystals.map(([x, y, w, h, a]) => `<g filter="url(#glow)" opacity=".6">${crystal(x, y, w, h, a)}</g>`).join(''), ...crystals.map(([x, y, w, h, a]) => crystal(x, y, w, h, a)).join(''),
    stroke('M104 52q-10 -10 -6 -24M148 52q12 -8 10 -24M128 52q-2 -20 -14 -30', 1.2, '#3a8a2a'), path(leaf(98, 28, 6, -2) + leaf(158, 28, 6, -1) + leaf(114, 22, 6, -2.6) + leaf(100, 40, 5, 3) + leaf(156, 40, 5, 0), '#6ae84a', `stroke="${SIL}" stroke-width=".3"`),
    rivets([[56, 69], [70, 69], [84, 69], [98, 69], [112, 69], [56, 113], [70, 113], [84, 113], [98, 113], [112, 113]], '#d8b060', 0.8), trim('M52 66h68M52 110h68', '#d8b060', 0.7, 0.7),
    gem(44, 96, 1.8, '#5ae8ff'), gem(38, 78, 1.2, '#6ae890'),
    path(moss(R, 86, 124, 34, 18) + moss(R, 60, 66, 6, 6) + moss(R, 114, 66, 5, 5), '#4ab83a', `stroke="${SIL}" stroke-width=".3"`),
    sparkles(R, 10, 90, 0, 170, 60, '#f0fff8', 1.6), specks(R, 20, 0, 0, 200, 100, '#c8ffe0', 0.3, 0.9, 0.6),
  ]);
}
