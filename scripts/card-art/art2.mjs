// Artifacts, part 2: blue and black, one crafted object or machine per cost (1-8).
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, moon, solid, blobPath, sparkle } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad } from './pairs2.mjs';
import { SIL, pool, stroke, beam, glyph, rays, sparkles } from './spellkit.mjs';

const defsU = (stops) => [lin('sky', stops), fireGrad(), rimFilter('rim', '#bfeaff', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsB = (stops = [[0, '#05020a'], [0.55, '#2a1034'], [1, '#5a2a4e']]) => [lin('sky', stops), fireGrad(), rimFilter('rim', '#d8b0ff', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const BRASS = '#d8a850';
const gear = (cx, cy, outer, inner, teeth, hole) => {
  const pts = [], step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step, w = step * 0.2, at = (ang, rr) => `${r1(cx + Math.cos(ang) * rr)} ${r1(cy + Math.sin(ang) * rr)}`;
    pts.push(at(a - step * 0.5 + w * 0.4, inner), at(a - w, outer), at(a + w, outer), at(a + step * 0.5 - w * 0.4, inner));
  }
  return `M${pts.join('L')}Z` + (hole ? blobPath(cx, cy, hole) : '');
};
const ring = (cx, cy, r) => `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
const spokes = (cx, cy, r0, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return `M${r1(cx + Math.cos(a) * r0)} ${r1(cy + Math.sin(a) * r0)}L${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`; }).join('');
const rivets = (pts, col, r = 0.7) => pts.map(([x, y]) => circ(x, y, r, col)).join('');
const gem = (x, y, r, col, core = '#ffffff') => `${circ(x, y, r * 3, col, 'opacity=".45" filter="url(#glow)"')}${circ(x, y, r, col)}${circ(x - r * 0.3, y - r * 0.3, r * 0.4, core)}`;
const glowStroke = (d, w, col, core) => stroke(d, w * 3, col, 'opacity=".5" filter="url(#glow)"') + stroke(d, w, core);
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}v${r1(2 * s)}h${r1(-8 * s)}v${r1(-2 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><path d="M${r1(x)} ${r1(y + 2.6 * s)}l${r1(-0.9 * s)} ${r1(1.6 * s)}h${r1(1.8 * s)}Z"/></g>`;
const teeth = (x, y, s, col) => stroke(`M${r1(x - 3 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}M${r1(x - 1 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}M${r1(x + 1 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}M${r1(x + 3 * s)} ${r1(y + 5.2 * s)}v${r1(1.8 * s)}`, 0.35 * s, col);
const bone = (x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = (-dy / n) * w * 0.55, ny = (dx / n) * w * 0.55; return taper([[x0, y0, w * 0.7], [x0 + dx * 0.5, y0 + dy * 0.5, w * 0.5], [x1, y1, w * 0.7]]) + blobPath(x0 + nx, y0 + ny, w * 0.5) + blobPath(x0 - nx, y0 - ny, w * 0.5) + blobPath(x1 + nx, y1 + ny, w * 0.5) + blobPath(x1 - nx, y1 - ny, w * 0.5); };
const ghost = (x, y, s, a = 0, col = '#d8c0ff', op = 0.75) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity="${op}"><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" filter="url(#glow)"/><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" opacity=".8"/><ellipse cx="-2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="0" cy="0" rx="1.2" ry="2" fill="#1a0820"/></g>`;
const bat = (x, y, s) => `M${r1(x)} ${r1(y)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0q${r1(2 * s)} 0 ${r1(3 * s)} ${r1(2 * s)}q${r1(2 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(3 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(1 * s)} ${r1(-2 * s)} ${r1(3 * s)} ${r1(-2 * s)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0Z`;
const candle = (x, gy, h, col = '#c88aff') => path(`M${r1(x - 1.6)} ${gy}v${-h}h3.2v${h}Z`, SIL) + `<ellipse cx="${x}" cy="${gy - h - 2.4}" rx="2.6" ry="4" fill="${col}" opacity=".5" filter="url(#glow)"/><path d="M${x} ${gy - h - 5}q1.6 2.6 0 4.4q-1.6 -1.8 0 -4.4Z" fill="#f0d8ff"/>`;
const shipS = (x, y, s) => `M${r1(x - 7 * s)} ${r1(y)}h${r1(14 * s)}l${r1(-2.5 * s)} ${r1(3 * s)}h${r1(-9 * s)}Z` + `M${r1(x - 0.4 * s)} ${r1(y)}v${r1(-11 * s)}h${r1(0.8 * s)}v${r1(11 * s)}Z` + `M${r1(x + 0.8 * s)} ${r1(y - 10 * s)}q${r1(5 * s)} ${r1(4 * s)} 0 ${r1(8.5 * s)}Z` + `M${r1(x - 0.8 * s)} ${r1(y - 9 * s)}q${r1(-4.5 * s)} ${r1(3.5 * s)} 0 ${r1(7.5 * s)}Z`;
const warrior = (x, y, h, v = 0) => { const k = h / 20, P = (d) => `<g transform="translate(${r1(x)} ${y}) scale(${r1(k)})">${d}</g>`; const spearUp = v % 2 === 0; return P(solid(taper([[-0.8, -9, 2.4], [-2, -4.5, 1.9], [-3, 0, 1.6]]) + taper([[0.8, -9, 2.4], [2, -4.5, 1.9], [3.2, 0, 1.6]]) + smooth([[-3, -9.5], [-3.6, -15], [-2, -16.6], [2, -16.6], [3.6, -15], [3, -9.5]]) + 'M0 -20.4a1.7 1.9 0 1 0 .01 0Z' + 'M-2.3 -18.2Q0 -22.6 2.3 -18.2Z' + taper([[-3, -15.5, 1.6], [-5, -13, 1.3], [-5.4, -11.5, 1.1]]) + 'M3 -12.5a3.2 3.2 0 1 0 .01 0Z') + (spearUp ? stroke('M-5.4 -4V-27', 0.8) + path('M-6.4 -26.6L-5.4 -30.4L-4.4 -26.6Z', SIL) : stroke('M-8 -10L-3 -26', 0.8) + path('M-3.8 -25.6L-2.4 -29.2L-2.2 -25.2Z', SIL))); };
const cultist = (x, gy, h, dir = 1) => { const k = h / 20; return `<g transform="translate(${r1(x)} ${gy}) scale(${r1(k * dir)} ${r1(k)})">${solid(smooth([[-5, 0], [-3.4, -10], [-2.6, -15], [-1.6, -18.6], [0.6, -19.6], [2.6, -18], [3, -15], [3.6, -10], [5, 0]]) + taper([[1.6, -13.5, 2], [4.6, -10, 1.6], [7, -11.5, 1.3]]))}</g>`; };

/* ------------------------------------------------------------------ blue */

/** U artifact 1: a tiny clockwork songbird with a wind-up key in its back perches on a brass stand by the sea at dusk, gears showing on its wing and one blue eye glowing. */
export function au1() {
  const R = rng(93101);
  const body = smooth([[82, 76], [90, 66], [102, 62], [114, 60], [120, 53], [126, 49], [132, 49], [137, 53], [147, 55, 0], [137, 58], [134, 63], [126, 73], [112, 81], [98, 83], [88, 81]]);
  const tail = smooth([[88, 78], [62, 90, 0], [61, 85, 0], [84, 71]]);
  const legs = stroke('M104 81L102 93M114 79L116 93', 1.6, SIL) + stroke('M98 94l4 -1 4 1M112 94l4 -1 4 1', 1.1, SIL);
  const key = taper([[100, 63, 2.4], [99, 52, 2]]) + ring(93.5, 47, 4.6) + ring(104.5, 47, 4.6);
  const stand = 'M84 93h44v3H84ZM104 96h4v22h-4ZM92 118h28l4 5H88Z';
  return svg(defsU([[0, '#0a1838'], [0.5, '#2a5c90'], [0.78, '#7ab8dc'], [1, '#1a4a70']]), [
    rect('url(#sky)'), pool('sun', 150, 96, 60, '#bfeaff', 0.55), moon(160, 30, 7, '#e8f6ff', 3),
    path('M-6 100H206V146H-6Z', '#1a4a74'), stroke('M10 106h30M120 108h40M60 112h50M150 116h40', 0.7, '#9ad8ff', 'opacity=".55"'),
    path('M-6 118Q40 112 80 120L132 120Q170 112 206 118V146H-6Z', '#0c1a2e'),
    path(cloud(40, 40, 22) + cloud(176, 58, 16), '#4a7aaa', 'opacity=".5" filter="url(#soft)"'),
    pool('aura', 108, 72, 40, '#8ad8ff', 0.6),
    g('filter="url(#rim)"', [path(tail, SIL), path(body, SIL), legs, `<path d="${key}" fill="${SIL}" fill-rule="evenodd"/>`, path(stand, SIL)]),
    stroke('M92 70Q104 62 120 66Q112 76 94 77', 0.6, BRASS, 'opacity=".9"'), stroke('M96 74l14 -4M100 77l14 -5', 0.45, BRASS, 'opacity=".7"'),
    path(gear(108, 71, 4.2, 3.2, 8, 1.2), BRASS, 'fill-rule="evenodd" opacity=".9"'), path(gear(99, 70, 2.6, 2, 7, 0.8), BRASS, 'fill-rule="evenodd" opacity=".8"'),
    stroke('M75 84l-11 3M77 81l-12 1', 0.4, BRASS, 'opacity=".6"'),
    gem(130, 53.5, 1.4, '#6ad8ff'),
    stroke('M150 46q4 -3 8 -1M156 40q5 -3 9 0M148 38q3 -2 6 -1', 0.6, '#d8f4ff', 'opacity=".8"'),
    sparkles(R, 8, 60, 30, 170, 90, '#e8f8ff', 1.4),
  ]);
}

/** U artifact 2: a brass armillary astrolabe of nested rings around a glowing blue star-core, set on a pedestal atop a moonlit tower parapet under a sky of stars. */
export function au2() {
  const R = rng(93102);
  const cx = 100, cy = 58;
  const rings = stroke(`M${cx - 30} ${cy}a30 30 0 1 0 60 0a30 30 0 1 0 -60 0Z`, 3.4, SIL) +
    `<ellipse cx="${cx}" cy="${cy}" rx="30" ry="10" fill="none" stroke="${SIL}" stroke-width="2.6" transform="rotate(-24 ${cx} ${cy})"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="11" ry="30" fill="none" stroke="${SIL}" stroke-width="2.6" transform="rotate(18 ${cx} ${cy})"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="30" ry="6" fill="none" stroke="${SIL}" stroke-width="2.2" transform="rotate(30 ${cx} ${cy})"/>` +
    stroke(`M${cx - 26} ${cy + 26}L${cx + 26} ${cy - 26}`, 1.6, SIL);
  const stand = `M${cx - 3} ${cy + 30}h6l2 16h-10ZM${cx - 14} ${cy + 46}h28l3 6h-34Z` + `M${cx - 32} ${cy + 2}h-4v-4h4ZM${cx + 32} ${cy + 2}h4v-4h-4Z` + `M${cx - 2} ${cy - 30}l2 -6 2 6Z`;
  const parapet = 'M-6 110H206V146H-6ZM-6 110V100h14v10ZM20 110V100h14v10ZM46 110V100h14v10ZM140 110V100h14v10ZM166 110V100h14v10ZM192 110V100h14v10Z';
  return svg(defsU([[0, '#02061a'], [0.6, '#123266'], [1, '#3a72a8']]), [
    rect('url(#sky)'), specks(R, 60, 0, 0, 200, 96, '#e8f4ff', 0.3, 1, 0.9),
    stroke('M20 20L48 30L60 18L84 24', 0.4, '#bfeaff', 'opacity=".5"'), stroke('M140 16L160 28L186 22L176 40', 0.4, '#bfeaff', 'opacity=".5"'),
    moon(178, 70, 8, '#e8f6ff', 3), ridge(R, 104, 4, 5, '#0e2448'),
    pool('core', cx, cy, 48, '#6ac8ff', 0.6),
    g('filter="url(#rim)"', [rings, path(stand, SIL), path(parapet, SIL)]),
    stroke(`M${cx - 30} ${cy}a30 30 0 1 0 60 0`, 0.7, BRASS, 'opacity=".75"'),
    `<ellipse cx="${cx}" cy="${cy}" rx="30" ry="10" fill="none" stroke="${BRASS}" stroke-width=".6" opacity=".7" stroke-dasharray="1.5 2" transform="rotate(-24 ${cx} ${cy})"/>`,
    stroke(spokes(cx, cy, 31.5, 34, 24), 0.5, '#bfeaff', 'opacity=".55"'),
    gem(cx, cy, 4.4, '#8ae0ff'), path(sparkle(cx, cy, 7), '#f4fbff'),
    gem(cx - 20, cy - 13, 1, '#bfeaff'), gem(cx + 24, cy + 6, 1, '#bfeaff'), gem(cx + 6, cy + 24, 0.9, '#bfeaff'),
    rivets([[cx - 34, cy], [cx + 34, cy], [cx, cy + 42]], BRASS, 0.8),
  ]);
}

/** U artifact 3: a long brass spyglass on a tripod at a cliff's edge, aimed out over the bright sea at a distant ship, its lens flashing blue. */
export function au3() {
  const R = rng(93103);
  const a = -14, ox = 70, oy = 74;
  const seg = (t0, t1, w0, w1) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), nx = -s, ny = c; const P = (t, o) => `${r1(ox + c * t + nx * o)} ${r1(oy + s * t + ny * o)}`; return `M${P(t0, -w0)}L${P(t1, -w1)}L${P(t1, w1)}L${P(t0, w0)}Z`; };
  const at = (t, o = 0) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); return [ox + c * t - s * o, oy + s * t + c * o]; };
  const tube = seg(-34, -8, 2.6, 3) + seg(-10, 26, 3.6, 4) + seg(24, 62, 4.6, 5.4) + seg(60, 70, 6.4, 6.4) + seg(-38, -33, 2, 2);
  const [lx, ly] = at(70), [mx, my] = at(14);
  const tri = taper([[mx, my + 4, 3], [mx - 22, 120, 2]]) + taper([[mx, my + 4, 3], [mx + 18, 120, 2]]) + taper([[mx, my + 4, 3], [mx - 2, 122, 2]]) + `M${r1(mx - 5)} ${r1(my + 2)}h10v6h-10Z`;
  const cliff = 'M-6 146V118Q20 112 60 116L130 118Q144 114 150 122L158 146Z';
  return svg(defsU([[0, '#0a2050'], [0.5, '#3a7ab8'], [0.8, '#a8dcf0'], [1, '#2a6a96']]), [
    rect('url(#sky)'), pool('sun', 172, 78, 50, '#f4fbff', 0.7),
    path(cloud(40, 30, 26) + cloud(140, 22, 18), '#d8f0ff', 'opacity=".55" filter="url(#soft)"'),
    path('M-6 90H206V146H-6Z', '#24689a'), stroke('M100 96h40M150 102h46M120 110h30M160 92h30', 0.7, '#d8f4ff', 'opacity=".6"'),
    path(shipS(176, 89, 0.9), '#14385a'), beam(lx, ly, 176, 82, 3, 1, '#d8f4ff', 0.3),
    path('M150 122Q170 112 206 116V146H150Z', '#0e2e48'),
    g('filter="url(#rim)"', [path(cliff, SIL), path(tri, SIL), path(tube, SIL)]),
    ...[-8, 25, 61].map((t) => { const [x0, y0] = at(t, -6), [x1, y1] = at(t, 6); return stroke(`M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}`, 0.9, BRASS, 'opacity=".85"'); }).join(''),
    stroke((() => { const [x0, y0] = at(0, -3.6), [x1, y1] = at(58, -5); return `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}`; })(), 0.5, '#bfeaff', 'opacity=".7"'),
    `<ellipse cx="${r1(lx)}" cy="${r1(ly)}" rx="2" ry="6.2" fill="#8ae0ff" transform="rotate(${a} ${r1(lx)} ${r1(ly)})"/>`, gem(lx, ly, 2.4, '#bfeaff'),
    path(sparkle(lx + 2, ly, 8), '#f4fbff'),
    stroke('M30 50q4 -3 8 0q4 -3 8 0M58 62q3 -2 6 0q3 -2 6 0', 0.7, '#0e2a48'),
    sparkles(R, 10, 110, 90, 200, 130, '#f4fbff', 1.4),
  ]);
}

/** U artifact 4: a great crystal orb held in the four bronze talons of a fluted pedestal, a tiny storm with lightning swirling inside the glass in a dark tower study. */
export function au4() {
  const R = rng(93104);
  const cx = 100, cy = 56, r = 26;
  const talons = [-1, 1].map((d) => taper([[cx + d * 6, cy + 30, 4], [cx + d * 20, cy + 24, 3.6], [cx + d * 28, cy + 8, 2.6], [cx + d * 26, cy - 4, 1.4], [cx + d * 22, cy - 9, 0.6]])).join('') + [-1, 1].map((d) => taper([[cx + d * 2, cy + 30, 3], [cx + d * 9, cy + 26, 2.6], [cx + d * 12, cy + 20, 1.4], [cx + d * 11, cy + 16, 0.6]])).join('');
  const ped = `M${cx - 9} ${cy + 28}h18l-3 6h-12ZM${cx - 5} ${cy + 34}h10l2 26h-14ZM${cx - 12} ${cy + 60}h24l4 6h-32ZM${cx - 18} ${cy + 66}h36v4h-36Z`;
  const win = 'M18 110V40a14 14 0 0 1 28 0V110ZM154 110V40a14 14 0 0 1 28 0V110Z';
  return svg(defsU([[0, '#060c22'], [0.6, '#16305a'], [1, '#24426a']]), [
    rect('url(#sky)'), path(win, '#3a7ab8'), specks(R, 16, 18, 26, 46, 110, '#e8f4ff', 0.3, 0.9, 0.8), specks(R, 16, 154, 26, 182, 110, '#e8f4ff', 0.3, 0.9, 0.8),
    stroke('M32 26V110M18 70h28M168 26V110M154 70h28', 1.6, '#0a1630'), ground(126, '#0c1830'), path('M-6 126H206', 'none', 'stroke="#4a8ac0" stroke-opacity=".5"'),
    pool('orb', cx, cy, 64, '#6ac8ff', 0.65), rays(cx, cy, r + 4, r + 22, 18, '#bfeaff', 0.6, 0.35),
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1a5a96"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#8ad8ff" opacity=".35" filter="url(#smoke)"/>`,
    path(cloud(cx - 4, cy - 8, 16) + cloud(cx + 8, cy - 4, 12), '#3a6a9a', 'opacity=".9"'),
    stroke(`M${cx - 18} ${cy + 6}q18 -10 36 0M${cx - 16} ${cy + 14}q16 -6 32 0`, 0.8, '#bfeaff', 'opacity=".55"'),
    `<g>${glowStroke(`M${cx + 2} ${cy - 4}L${cx - 4} ${cy + 6}L${cx + 2} ${cy + 7}L${cx - 6} ${cy + 20}`, 1, '#8ae0ff', '#f4fbff')}</g>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#d8f4ff" stroke-width="1.2" opacity=".9"/>`, path(`M${cx - 16} ${cy - 14}q8 -10 20 -10`, 'none', 'stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".7"'),
    g('filter="url(#rim)"', [path(talons, SIL), path(ped, SIL)]),
    stroke(`M${cx - 2} ${cy + 36}v22M${cx + 2} ${cy + 36}v22`, 0.5, BRASS, 'opacity=".7"'), gem(cx, cy + 31, 1.6, '#8ae0ff'),
    sparkles(R, 10, 50, 20, 150, 100, '#e8f8ff', 1.4),
  ]);
}

/** U artifact 5: a tall standing scrying mirror in an ornate silver frame with clawed feet, its glass showing a moonlit sea far away instead of the dark hall it stands in. */
export function au5() {
  const R = rng(93105);
  const cx = 100, cy = 58, rx = 22, ry = 34;
  const frame = `M${cx - rx - 5} ${cy}a${rx + 5} ${ry + 5} 0 1 0 ${2 * rx + 10} 0a${rx + 5} ${ry + 5} 0 1 0 ${-2 * rx - 10} 0Z` + `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  const crest = `M${cx - 10} ${cy - ry - 3}Q${cx - 14} ${cy - ry - 12} ${cx - 6} ${cy - ry - 12}Q${cx} ${cy - ry - 20} ${cx + 6} ${cy - ry - 12}Q${cx + 14} ${cy - ry - 12} ${cx + 10} ${cy - ry - 3}Z` + [-1, 1].map((d) => taper([[cx + d * (rx + 4), cy - 6, 3], [cx + d * (rx + 10), cy - 2, 2], [cx + d * (rx + 9), cy + 6, 1.2]])).join('');
  const base = path(`M${cx - 6} ${cy + ry + 3}h12v8h-12ZM${cx - 4} ${cy + ry + 11}h8v6h-8ZM${cx - 20} ${cy + ry + 17}h40l-2 4H${cx - 18}Z` + [-1, 1].map((d) => taper([[cx + d * 16, cy + ry + 20, 3.4], [cx + d * 22, cy + ry + 26, 2.6], [cx + d * 25, cy + ry + 30, 1.6]]) + `M${r1(cx + d * 25 - 3)} ${cy + ry + 30}h6l${d * 2} 2h-10Z`).join(''), SIL);
  const clip = `<clipPath id="mir"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>`;
  const view = `<g clip-path="url(#mir)"><rect x="${cx - rx}" y="${cy - ry}" width="${2 * rx}" height="${2 * ry}" fill="url(#mv)"/>${moon(cx + 6, cy - 14, 5, '#f4fbff', 3)}<path d="M${cx - rx} ${cy + 8}H${cx + rx}V${cy + ry}H${cx - rx}Z" fill="#1e5a8a"/>${stroke(`M${cx - 14} ${cy + 12}h12M${cx + 2} ${cy + 16}h14M${cx - 8} ${cy + 22}h16M${cx + 4} ${cy + 10}h6`, 0.8, '#d8f4ff', 'opacity=".8"')}${path(shipS(cx - 10, cy + 8, 0.6), '#0c2440')}${specks(R, 14, cx - rx, cy - ry, cx + rx, cy, '#ffffff', 0.3, 0.8, 0.9)}<path d="M${cx - 14} ${cy - 26}l10 -6v40l-10 6Z" fill="#ffffff" opacity=".12"/></g>`;
  const pillars = 'M14 126V20h16v106ZM170 126V20h16v106ZM10 20h24v-6H10ZM166 20h24v-6h-24Z';
  return svg([...defsU([[0, '#04081a'], [0.6, '#0e2040'], [1, '#1a3256']]), lin('mv', [[0, '#0a2050'], [0.6, '#3a7ab8'], [1, '#a8dcf0']]), clip], [
    rect('url(#sky)'), path(pillars, '#132a4c'), stroke('M22 30V118M178 30V118', 1, '#0a1a34'), ground(126, '#0a1630'),
    path('M40 126L100 112L160 126Z', '#2a5a8a', 'opacity=".4"'),
    pool('glass', cx, cy, 56, '#6ac8ff', 0.55), view,
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#bfeaff" stroke-width="1.6" opacity=".6" filter="url(#glow)"/>`,
    g('filter="url(#rim)"', [`<path d="${frame}" fill="${SIL}" fill-rule="evenodd"/>`, path(crest, SIL), base]),
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx + 2.5}" ry="${ry + 2.5}" fill="none" stroke="#c8d8e8" stroke-width=".5" stroke-dasharray="1 1.6" opacity=".8"/>`,
    gem(cx, cy - ry - 11, 1.8, '#8ae0ff'),
    sparkles(R, 8, 40, 20, 160, 110, '#e8f8ff', 1.2),
  ]);
}

/** U artifact 6: a riveted iron diving bell hangs on its chain deep underwater, round portholes blazing blue light into the dark as fish and bubbles drift past the kelp. */
export function au6() {
  const R = rng(93106);
  const cx = 100;
  const bell = `M${cx - 30} 104Q${cx - 34} 100 ${cx - 28} 96Q${cx - 26} 60 ${cx - 16} 46Q${cx} 34 ${cx + 16} 46Q${cx + 26} 60 ${cx + 28} 96Q${cx + 34} 100 ${cx + 30} 104Z` + `M${cx - 8} 40h16v-6h-16ZM${cx - 3} 34a4 4 0 1 1 6 0Z`;
  const holes = [[cx - 13, 70, 6], [cx + 13, 70, 6], [cx, 58, 4.6]];
  const bellD = bell + holes.map(([x, y, rr]) => ring(x, y, rr)).join('');
  const chain = Array.from({ length: 8 }, (_, i) => `<ellipse cx="${cx}" cy="${r1(29 - i * 4.4)}" rx="${i % 2 ? 0.9 : 1.8}" ry="2.6" fill="none" stroke="${SIL}" stroke-width="1.2"/>`).join('');
  const fish = (x, y, s, d = 1) => `M${r1(x)} ${r1(y)}q${r1(d * 6 * s)} ${r1(-4 * s)} ${r1(d * 12 * s)} 0q${r1(-d * 6 * s)} ${r1(4 * s)} ${r1(-d * 12 * s)} 0ZM${r1(x + d * 11 * s)} ${r1(y)}l${r1(d * 4 * s)} ${r1(-3 * s)}v${r1(6 * s)}Z`;
  const kelp = (x, h, d) => taper([[x, 142, 3], [x + d * 4, 142 - h * 0.35, 2.6], [x - d * 3, 142 - h * 0.7, 2], [x + d * 2, 142 - h, 0.8]]);
  return svg(defsU([[0, '#3a9ad0'], [0.35, '#145288'], [1, '#04122a']]), [
    rect('url(#sky)'), ...[60, 100, 140].map((x, i) => beam(x + 10, -4, x - 20 + i * 10, 130, 4, 16, '#bfeaff', 0.12)).join(''),
    path(fish(30, 40, 0.8) + fish(44, 50, 0.6) + fish(160, 30, 0.7, -1) + fish(170, 46, 0.5, -1), '#0c3a64', 'opacity=".8"'),
    path('M-6 128Q50 118 100 124Q150 118 206 126V146H-6Z', '#041020'),
    pool('lamp', cx, 74, 60, '#6ad8ff', 0.6),
    ...holes.map(([x, y, rr]) => circ(x, y, rr + 0.6, '#bfeaff') + circ(x, y, rr * 0.6, '#ffffff', 'opacity=".7"')).join(''),
    beam(cx - 14, 72, 30, 104, 4, 18, '#8ae0ff', 0.25), beam(cx + 14, 72, 172, 104, 4, 18, '#8ae0ff', 0.25),
    g('filter="url(#rim)"', [`<path d="${bellD}" fill="${SIL}" fill-rule="evenodd"/>`, chain, path(kelp(18, 60, 1) + kelp(30, 42, -1) + kelp(176, 64, -1) + kelp(188, 46, 1), SIL), path(fish(140, 86, 1.0, -1) + fish(50, 96, 0.8), SIL)]),
    stroke(`M${cx - 26} 84Q${cx} 80 ${cx + 26} 84M${cx - 29} 97Q${cx} 93 ${cx + 29} 97`, 0.6, '#5a8aaa', 'opacity=".9"'),
    rivets([-22, -14, -6, 2, 10, 18].map((d) => [cx + d + 2, 83]).concat([-24, -16, -8, 0, 8, 16, 24].map((d) => [cx + d, 96])), '#8ac8e8', 0.6),
    ...holes.map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="none" stroke="#8ac8e8" stroke-width=".5"/>`).join(''),
    ...[[cx - 30, 102], [cx + 32, 98], [cx + 4, 36], [cx + 6, 14]].map(([x, y], i) => Array.from({ length: 4 }, (_, k) => `<circle cx="${r1(x + between(R, -3, 3))}" cy="${r1(y - k * 7 - i)}" r="${r1(1.4 - k * 0.2)}" fill="none" stroke="#d8f4ff" stroke-width=".5" opacity=".8"/>`).join('')).join(''),
    specks(R, 30, 0, 0, 200, 130, '#bfeaff', 0.3, 0.9, 0.6),
  ]);
}

/** U artifact 7: a vast ribbed airship with whirling propellers and a lit gondola sails above a sea of clouds, tiny towers and a harbor far below lit by the evening sun. */
export function au7() {
  const R = rng(93107);
  const env = smooth([[22, 46], [34, 32], [70, 24], [120, 24], [158, 30], [178, 42], [182, 48, 0], [176, 56], [154, 64], [116, 68], [70, 68], [36, 62]]);
  const fins = 'M30 46L10 30L16 46L10 62L30 54Z' + 'M40 46L26 40L28 50Z';
  const gond = 'M74 72h56l-6 12H82ZM84 66h4l-4 6h-4ZM118 66h4l4 6h-4Z' + 'M100 84v4h2v-4Z';
  const prop = (x, y) => taper([[x, y, 1.6], [x - 8, y, 1.4]]) + `M${x - 9} ${y - 7}l2 0 1 7 -1 7 -2 0 -1 -7Z` + `M${x - 2} ${y - 2}h4v4h-4Z`;
  const props = prop(76, 78) + prop(74, 50) + `M${74 - 10} ${50 - 1}h2v2h-2Z`;
  return svg(defsU([[0, '#0a1a44'], [0.45, '#3a6aa8'], [0.75, '#d8c0b0'], [1, '#f0d8a8']]), [
    rect('url(#sky)'), pool('sun', 150, 100, 70, '#fff0c8', 0.6),
    ridge(R, 110, 3, 6, '#5a7aa0'), path('M30 112v-10h3v-4h3v4h3v10ZM150 112v-14h2l2 -6 2 6h2v14ZM170 112v-8h6v8Z', '#3a5a80'),
    path(cloud(20, 118, 34) + cloud(80, 122, 40) + cloud(140, 118, 36) + cloud(196, 122, 34), '#e8f0f8', 'opacity=".8" filter="url(#soft)"'),
    path(cloud(50, 130, 30) + cloud(120, 132, 36) + cloud(180, 132, 30), '#ffffff', 'opacity=".75"'),
    path(cloud(184, 20, 20) + cloud(14, 16, 18), '#8aaad0', 'opacity=".5" filter="url(#soft)"'),
    pool('ship', 104, 50, 70, '#8ad8ff', 0.35),
    g('filter="url(#rim)"', [path(fins, SIL), path(env, SIL), path(gond, SIL), path(props, SIL), stroke('M80 68L90 72M124 68L114 72M96 68v4M108 68v4', 0.8, SIL)]),
    stroke('M52 27Q48 46 52 65M80 24Q76 46 80 68M110 24Q106 46 110 68M140 26Q136 46 140 66M164 34Q160 46 164 60', 0.6, '#8ac0e8', 'opacity=".7"'),
    stroke('M26 46H180', 0.5, '#8ac0e8', 'opacity=".5"'),
    ...[86, 94, 102, 110, 118].map((x) => path(`M${x} 75h4v4h-4Z`, '#ffe8a0')).join(''),
    `<ellipse cx="66" cy="78" rx="1.6" ry="7.6" fill="#bfeaff" opacity=".5"/><ellipse cx="64" cy="50" rx="1.6" ry="7.6" fill="#bfeaff" opacity=".5"/>`,
    stroke('M60 78h-6M60 74h-8M60 82h-7', 0.5, '#d8f4ff', 'opacity=".6"'),
    path(cloud(30, 70, 10) + cloud(16, 76, 8), '#d8e8f8', 'opacity=".5"'),
    path('M150 82q3 -2 6 0q3 -2 6 0M166 92q2 -1.5 4 0q2 -1.5 4 0', 'none', 'stroke="#1a2a48" stroke-width=".7"'),
    sparkles(R, 8, 20, 10, 190, 90, '#ffffff', 1.2),
  ]);
}

/** U artifact 8: a colossal tide engine of towers and a half-sunken titanic gear stands in the open sea, its glowing blue core hauling the ocean up into a wave that dwarfs the tiny ships and lighthouse. */
export function au8() {
  const R = rng(93108);
  const gx = 100, gy = 88;
  const big = gear(gx, gy, 46, 40, 20, 0) + ring(gx, gy, 32) + ring(gx, gy, 10);
  const spokeD = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a); return taper([[gx + c * 10, gy + s * 10, 5], [gx + c * 33, gy + s * 33, 4]]); }).join('');
  const towers = [-1, 1].map((d) => { const x = gx + d * 58; return `M${x - 8} 104V30l3 -8h10l3 8V104Z` + `M${x - 11} 30h22v-3h-22Z` + `M${x - 2} 22V8h4v14Z` + taper([[x - d * 8, 44, 3.4], [gx + d * 30, 52, 2.6], [gx + d * 4, 46, 2]]); }).join('') + 'M38 76h124v5H38Z';
  const lighthouse = 'M182 112l2 -18h4l2 18ZM183 94h6v-3h-6ZM184 91l2 -3 2 3Z';
  return svg(defsU([[0, '#040a24'], [0.5, '#163e78'], [1, '#3a86b8']]), [
    rect('url(#sky)'), moon(160, 18, 7, '#e8f6ff', 3), specks(R, 30, 0, 0, 200, 40, '#e8f4ff', 0.3, 0.8, 0.8),
    path('M-6 70C10 30 40 10 80 14C120 18 150 4 206 16V104H-6Z', '#1e66a0', 'opacity=".7"'),
    path('M-6 70C10 30 40 10 80 14C120 18 150 4 206 16', 'none', 'stroke="#d8f4ff" stroke-width="1.4" opacity=".8"'),
    path('M-6 70C4 44 16 30 30 26C40 24 46 30 40 36C36 30 28 32 24 40C16 52 8 62 -6 76Z', '#e8f8ff', 'opacity=".75"'),
    path('M186 16C196 12 206 14 206 14V24C200 20 192 20 186 16Z', '#e8f8ff', 'opacity=".6"'),
    path(cloud(30, 22, 12) + cloud(76, 14, 10) + cloud(140, 12, 12) + cloud(186, 18, 10), '#e8f8ff', 'opacity=".7" filter="url(#soft)"'),
    stroke('M10 60C30 40 50 30 70 30M150 26C170 22 186 24 200 30M60 50C80 40 100 40 120 36', 0.8, '#bfeaff', 'opacity=".5"'),
    pool('core', gx, gy, 70, '#6ad8ff', 0.7), rays(gx, gy, 36, 80, 24, '#bfeaff', 0.7, 0.35),
    beam(gx, gy, gx, 10, 6, 20, '#bfeaff', 0.25),
    g('filter="url(#rim)"', [path(towers, SIL), `<path d="${big + spokeD}" fill="${SIL}" fill-rule="evenodd"/>`]),
    gem(gx, gy, 6, '#8ae0ff'), path(sparkle(gx, gy, 12), '#f4fbff'),
    `<circle cx="${gx}" cy="${gy}" r="32" fill="none" stroke="#8ae0ff" stroke-width=".8" opacity=".7"/>`,
    ...[-1, 1].map((d) => [40, 56, 72, 88].map((y) => path(`M${gx + d * 58 - 2} ${y}h4v5h-4Z`, '#8ae0ff')).join('')).join(''),
    path('M-6 104H206V146H-6Z', '#0e3a64'),
    path('M-6 104Q20 98 40 104T80 104T120 104T160 104T206 104', 'none', 'stroke="#bfeaff" stroke-width="1" opacity=".8"'),
    stroke('M10 116h30M70 120h50M140 114h40M30 128h40M120 132h50', 0.8, '#8ad8ff', 'opacity=".5"'),
    g('filter="url(#rim)"', [path(shipS(24, 124, 0.9) + shipS(158, 130, 0.7) + shipS(60, 134, 0.5) + lighthouse + 'M176 114h20v-4h-20Z', SIL)]),
    path('M180 92l-30 -6v8Z', '#ffe8a0', 'opacity=".4"'),
    sparkles(R, 10, 20, 30, 180, 100, '#e8f8ff', 1.6),
  ]);
}

/* ------------------------------------------------------------------ black */

/** B artifact 1: a cursed wavy-bladed dagger with a violet eye-gem in its guard stands stabbed point-down into a stone slab, dark mist curling off the steel. */
export function ab1() {
  const R = rng(93201);
  const cx = 100;
  const bladeD = `M${cx - 6} 50Q${cx - 10} 60 ${cx - 5.4} 68Q${cx - 1.6} 76 ${cx - 5.6} 84Q${cx - 8} 92 ${cx - 3} 100L${cx} 108L${cx + 3} 100Q${cx + 8} 92 ${cx + 5.6} 84Q${cx + 1.6} 76 ${cx + 5.4} 68Q${cx + 10} 60 ${cx + 6} 50Z`;
  const guard = `M${cx - 16} 48Q${cx - 20} 42 ${cx - 14} 40Q${cx - 16} 45 ${cx - 6} 45H${cx + 6}Q${cx + 16} 45 ${cx + 14} 40Q${cx + 20} 42 ${cx + 16} 48Q${cx + 8} 52 ${cx} 50Q${cx - 8} 52 ${cx - 16} 48Z`;
  const grip = `M${cx - 2.6} 44V24h5.2V44Z` + blobPath(cx, 20, 4.6) + `M${cx - 2} 16l2 -6 2 6Z`;
  const slab = 'M58 106L66 98H136L144 106V120H58Z';
  return svg(defsB(), [
    rect('url(#sky)'), moon(160, 26, 8, '#e8d0f0', 3), ridge(R, 104, 4, 6, '#1e0e24'), ground(118, '#120814'),
    pool('aura', cx, 66, 50, '#a86aff', 0.65),
    path(cloud(cx - 14, 60, 12) + cloud(cx + 16, 46, 10) + cloud(cx - 6, 30, 8), '#b88aff', 'opacity=".35" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(slab, SIL), path(bladeD, SIL), path(guard, SIL), path(grip, SIL)]),
    stroke(`M${cx} 52Q${cx - 2.6} 62 ${cx} 70Q${cx + 2.6} 78 ${cx} 86Q${cx - 2} 94 ${cx} 104`, 0.5, '#c8b0e8', 'opacity=".8"'),
    stroke(`M${cx - 2.6} 28h5.2M${cx - 2.6} 32h5.2M${cx - 2.6} 36h5.2M${cx - 2.6} 40h5.2`, 0.5, '#6a4a8a'),
    gem(cx, 46.4, 1.8, '#c86aff', '#ffe0ff'), gem(cx, 20, 1.6, '#c86aff', '#ffe0ff'),
    stroke('M70 104l8 -2M120 102l10 2M90 110l-4 6M112 108l4 6', 0.6, '#3a2444'),
    path(`M${cx - 6} 99q-2 6 -1 11q1 -5 3 -8ZM${cx + 5} 100q3 5 2 10q-2 -4 -3 -7Z`, '#a83a8a', 'opacity=".85"'),
    stroke(`M${cx - 6} 60q-14 -8 -10 -22M${cx + 6} 76q16 -4 18 -20M${cx - 5} 88q-18 2 -24 -10`, 0.7, '#d8a8ff', 'opacity=".6" stroke-dasharray="2 2"'),
    specks(R, 24, 40, 10, 160, 110, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** B artifact 2: an iron lantern caged around a grinning skull hangs from a crooked hook-post on a graveyard path, violet fire pouring from the skull's eyes through the panes. */
export function ab2() {
  const R = rng(93202);
  const cx = 116, top = 40;
  const post = 'M42 128V24h5v104ZM42 24h4l2 -2h66v4H50l-4 4Z' + taper([[50, 40, 3], [70, 25, 2.4]]) + `M${cx - 1} 24h2v8h-2Z`;
  const lamp = `M${cx - 4} ${top - 8}h8v4h-8ZM${cx - 3} ${top - 10}a3 3 0 1 1 6 0Z` + `M${cx - 16} ${top + 4}L${cx} ${top - 6}L${cx + 16} ${top + 4}Z` + `M${cx - 16} ${top + 4}h32v3h-32Z` + `M${cx - 15} ${top + 7}h3v34h-3ZM${cx + 12} ${top + 7}h3v34h-3ZM${cx - 1} ${top + 7}h2v34h-2Z` + `M${cx - 17} ${top + 41}h34v4h-34ZM${cx - 10} ${top + 45}h20l-4 5h-12Z`;
  const sk = skullD(cx, top + 20, 1.5);
  const stones = 'M146 128V112a7 7 0 0 1 14 0V128ZM170 128V106h3v-6h4v6h3v22ZM10 128V116a5 5 0 0 1 10 0V128Z';
  return svg(defsB(), [
    rect('url(#sky)'), moon(170, 30, 10, '#e8d8f8', 4), ridge(R, 108, 4, 6, '#22102a'), ground(124, '#120814'),
    path('M70 124L104 112H130L160 124Z', '#2a1a2a', 'opacity=".7"'),
    pool('lamp', cx, top + 24, 56, '#b86aff', 0.75),
    path(`M${cx - 12} ${top + 7}h24v34h-24Z`, '#a86ae0', 'opacity=".55"'), path(`M${cx - 12} ${top + 7}h24v34h-24Z`, '#e0b8ff', 'opacity=".35" filter="url(#glow)"'),
    g('filter="url(#rim)"', [path(post, SIL), path(stones, SIL), path(sk, SIL), path(lamp, SIL)]),
    sockets(cx, top + 20, 1.5, '#e0a8ff'), teeth(cx, top + 20, 1.5, '#6a4a8a'),
    path(`M${cx - 3.6} ${top + 18}q-2 -8 1 -14q0 6 2 9ZM${cx + 3.6} ${top + 18}q2 -8 -1 -14q0 6 -2 9Z`, '#f0d0ff', 'opacity=".85"'),
    path(`M${cx - 2} ${top + 49}q2 6 0 12M${cx + 2} ${top + 50}q-1 4 1 8`, 'none', 'stroke="#c88aff" stroke-width=".7" opacity=".6"'),
    path(bat(70, 50, 0.8) + bat(156, 64, 0.6) + bat(30, 70, 0.5), SIL),
    specks(R, 26, 60, 20, 180, 120, '#d8b0ff', 0.3, 1, 0.7),
  ]);
}

/** B artifact 3: a crude bone idol of a horned skull on a spine pole with rib arms stands on a rock among violet candles, its sockets glowing over the offerings. */
export function ab3() {
  const R = rng(93203);
  const cx = 100, sy = 40;
  const sk = skullD(cx, sy, 2.2);
  const hornsD = [-1, 1].map((d) => taper([[cx + d * 9, sy - 6, 4], [cx + d * 20, sy - 14, 3], [cx + d * 22, sy - 26, 1.6], [cx + d * 18, sy - 32, 0.6]])).join('');
  const spine = Array.from({ length: 8 }, (_, i) => `M${cx - 4 + (i % 2) * 0.4} ${sy + 15 + i * 6}h8l-1 4h-6Z`).join('') + `M${cx - 1.4} ${sy + 15}h2.8v50h-2.8Z`;
  const ribs = [0, 1, 2].map((i) => [-1, 1].map((d) => taper([[cx + d * 3, sy + 22 + i * 7, 2.6], [cx + d * (16 - i * 2), sy + 20 + i * 7, 2.2], [cx + d * (20 - i * 3), sy + 30 + i * 7, 1.4], [cx + d * (14 - i * 3), sy + 37 + i * 7, 0.6]])).join('')).join('');
  const arms = [-1, 1].map((d) => taper([[cx + d * 6, sy + 18, 3], [cx + d * 26, sy + 10, 2.4], [cx + d * 32, sy - 2, 1.8]])).join('');
  const fingers = [-1, 1].map((d) => `M${r1(cx + d * 32)} ${sy - 2}l${d * -3} -5M${r1(cx + d * 32)} ${sy - 2}l${d * 1} -6M${r1(cx + d * 32)} ${sy - 2}l${d * 4} -4`).join('');
  const rock = 'M58 120Q60 104 74 102L126 102Q140 104 142 120Z';
  return svg(defsB([[0, '#06020c'], [0.55, '#301238'], [1, '#6a2a50']]), [
    rect('url(#sky)'), moon(40, 24, 7, '#e8d0f0', 3), ridge(R, 108, 5, 6, '#22102a'), ground(120, '#120814'),
    pool('idol', cx, 60, 56, '#a86aff', 0.65),
    g('filter="url(#rim)"', [path(rock, SIL), path(spine, SIL), path(ribs, SIL), path(arms, SIL), stroke(fingers, 1.1, SIL), path(hornsD, SIL), path(sk, SIL)]),
    sockets(cx, sy, 2.2, '#e0a8ff'), teeth(cx, sy, 2.2, '#6a4a8a'),
    `<circle cx="${cx - 5.3}" cy="${sy + 0.9}" r="5" fill="#c86aff" opacity=".4" filter="url(#glow)"/><circle cx="${cx + 5.3}" cy="${sy + 0.9}" r="5" fill="#c86aff" opacity=".4" filter="url(#glow)"/>`,
    candle(64, 104, 8), candle(76, 102, 12), candle(124, 102, 10), candle(136, 104, 7), candle(46, 122, 6), candle(156, 122, 9),
    path(skullD(88, 108, 0.6) + skullD(112, 109, 0.55), '#d8c8e0', 'opacity=".75"'), stroke('M94 112l12 -2M92 114l14 1', 1.2, '#c8b8d0', 'opacity=".7"'),
    stroke('M100 60q-30 -10 -40 -40M100 60q30 -12 42 -42', 0.6, '#d8a8ff', 'opacity=".45" stroke-dasharray="2 3"'),
    specks(R, 26, 30, 10, 170, 110, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** B artifact 4: a jeweled black chalice on a draped altar overflows with glowing blood-violet liquid that spills down its stem, candles and bats around it in a dark crypt. */
export function ab4() {
  const R = rng(93204);
  const cx = 100;
  const cup = `M${cx - 22} 40Q${cx - 22} 66 ${cx - 6} 72Q${cx - 3} 74 ${cx - 3} 80V92Q${cx - 4} 98 ${cx - 16} 102H${cx + 16}Q${cx + 4} 98 ${cx + 3} 92V80Q${cx + 3} 74 ${cx + 6} 72Q${cx + 22} 66 ${cx + 22} 40Z` + `M${cx - 6} 84h12v4h-12Z` + `M${cx - 24} 38h48v3h-48Z`;
  const altar = 'M50 102H150V108H50ZM56 108H144V126H56Z';
  const cloth = 'M60 108H140L136 122Q128 116 120 122Q110 116 100 122Q90 116 80 122Q72 116 64 122Z';
  const arches = 'M-6 126V36Q14 10 34 36V126ZM166 126V36Q186 10 206 36V126Z';
  return svg(defsB([[0, '#0c0410'], [0.6, '#2a0e2c'], [1, '#4a1a38']]), [
    rect('url(#sky)'), path(arches, '#3a1a3e'), path('M2 126V40Q14 22 26 40V126ZM174 126V40Q186 22 198 40V126Z', '#1a0a1c'),
    ground(126, '#0e0610'), pool('cup', cx, 44, 56, '#d04a9a', 0.6), rays(cx, 40, 26, 60, 16, '#f0a8e8', 0.6, 0.3),
    g('filter="url(#rim)"', [path(altar, SIL), path(cup, SIL)]),
    path(cloth, '#3a1240'), stroke('M60 108H140', 0.6, '#c86aff', 'opacity=".6"'), path('M96 108h8l-1 10l-3 3l-3 -3Z', '#6a2a6a'),
    `<ellipse cx="${cx}" cy="39.5" rx="22" ry="3.4" fill="#e04aa0" filter="url(#glow)" opacity=".8"/><ellipse cx="${cx}" cy="39.5" rx="21" ry="2.6" fill="#a8126a"/><ellipse cx="${cx - 4}" cy="39" rx="9" ry="1.2" fill="#ff8ad0" opacity=".8"/>`,
    path(`M${cx + 17} 41q4 10 2 20q-1 4 -2 0q-1 -8 -3 -18ZM${cx - 20} 41q-2 8 -1 13q1 3 2 0q0 -6 2 -12ZM${cx + 2} 72q2 8 1 14q-1 3 -2 0q-1 -6 0 -12Z`, '#c81a7a'),
    path(`M${cx + 16} 102q6 0 10 3h-12ZM${cx - 4} 102q-2 0 -6 2h8Z`, '#c81a7a', 'opacity=".85"'),
    gem(cx - 11, 52, 1.4, '#c86aff', '#ffe0ff'), gem(cx, 56, 1.8, '#ff4a8a', '#ffe0ff'), gem(cx + 11, 52, 1.4, '#c86aff', '#ffe0ff'),
    stroke(`M${cx - 20} 46Q${cx} 52 ${cx + 20} 46`, 0.5, '#8a5aa8'),
    candle(62, 102, 10), candle(70, 102, 6), candle(132, 102, 8), candle(140, 102, 12),
    path(bat(40, 30, 0.9) + bat(160, 24, 0.8) + bat(60, 16, 0.5) + bat(146, 50, 0.5), SIL),
    specks(R, 24, 30, 10, 170, 110, '#f0b0e0', 0.3, 0.9, 0.7),
  ]);
}

/** B artifact 5: an iron maiden stands open in a dungeon, its faced lid swung aside to bare rows of spikes inside both halves, chains hanging and violet moonlight falling through the bars. */
export function ab5() {
  const R = rng(93205);
  const cx = 82;
  const shell = smooth([[cx - 18, 124], [cx - 20, 80], [cx - 16, 56], [cx - 12, 44], [cx - 11, 32], [cx, 20], [cx + 11, 32], [cx + 12, 44], [cx + 16, 56], [cx + 20, 80], [cx + 18, 124]]);
  const inner = smooth([[cx - 13, 120], [cx - 15, 80], [cx - 12, 58], [cx - 9, 50, 0], [cx + 9, 50, 0], [cx + 12, 58], [cx + 15, 80], [cx + 13, 120]]);
  const lid = smooth([[cx + 19, 52, 0], [cx + 38, 44, 0], [cx + 44, 64], [cx + 46, 90], [cx + 44, 130, 0], [cx + 19, 122, 0]]);
  const lidIn = smooth([[cx + 23, 56, 0], [cx + 36, 51, 0], [cx + 40, 66], [cx + 41.5, 90], [cx + 40, 124, 0], [cx + 23, 118, 0]]);
  const bars = 'M150 18h30v26h-30ZM154 18v26M160 18v26M166 18v26M172 18v26M176 18v26';
  const chainD = (x, y0, y1) => Array.from({ length: Math.floor((y1 - y0) / 4) }, (_, i) => `<ellipse cx="${x}" cy="${y0 + i * 4}" rx="${i % 2 ? 0.7 : 1.6}" ry="2.2" fill="none" stroke="${SIL}" stroke-width="1"/>`).join('');
  const sideSpikes = Array.from({ length: 8 }, (_, i) => { const y = 58 + i * 8; const xl = cx - (y < 70 ? 12 + (y - 58) * 0.2 : 14.6), xr = cx + (y < 70 ? 12 + (y - 58) * 0.2 : 14.6); return `M${r1(xl)} ${r1(y - 1.5)}l5 1.5l-5 1.5ZM${r1(xr)} ${r1(y - 1.5)}l-5 1.5l5 1.5Z`; }).join('');
  const backSpikes = [[cx - 4, 64], [cx + 4, 72], [cx - 4, 82], [cx + 4, 92], [cx - 4, 102], [cx + 4, 110]].map(([x, y]) => `M${x - 1.6} ${y}l1.6 -1.6l1.6 1.6l-1.6 1.6Z`).join('');
  const lidSpikes = Array.from({ length: 7 }, (_, i) => [cx + 27, cx + 35].map((x) => { const y = 62 + i * 8.6 + (x - cx - 27) * -0.2; return `M${r1(x + 2)} ${r1(y - 1.6)}l-4.6 1.6l4.6 1.6Z`; }).join('')).join('');
  return svg(defsB([[0, '#0a040e'], [0.6, '#22102a'], [1, '#341838']]), [
    rect('url(#sky)'), ...Array.from({ length: 7 }, (_, r) => Array.from({ length: 9 }, (_, c) => path(`M${c * 24 - (r % 2) * 12} ${r * 18}h22v16h-22Z`, '#2a1430', 'opacity=".8"')).join('')).join(''),
    path('M150 18h30v26h-30Z', '#c8a0ff', 'opacity=".55"'), beam(165, 31, 100, 124, 14, 40, '#b88aff', 0.18),
    ground(124, '#0e0610'),
    pool('in', cx + 8, 76, 52, '#c84aa0', 0.55),
    g('filter="url(#rim)"', [chainD(26, 0, 70), chainD(40, 0, 50), path('M20 70h12v3h-12ZM36 50h8v3h-8Z', SIL), stroke(bars, 1.6, SIL), path(lid, SIL), path(shell, SIL)]),
    path(inner, '#4a1030'), path(inner, '#d83a7a', 'opacity=".35" filter="url(#glow)"'), path(lidIn, '#3e0e2a'), path(lidIn, '#c83a7a', 'opacity=".3" filter="url(#glow)"'),
    path(sideSpikes + backSpikes + Array.from({ length: 4 }, (_, i) => `M${cx - 6 + i * 4} 120l1 -6l1 6Z`).join(''), '#e0d0e8'),
    path(lidSpikes, '#e0d0e8'),
    stroke(`M${cx - 6} 31.5q2 -1.5 4 0M${cx + 2} 31.5q2 -1.5 4 0M${cx} 33v4M${cx - 3} 41q3 1.6 6 0`, 0.8, '#b890e0'), path(`M${cx - 6.5} 22l2.2 -4 2 3 2.3 -4 2.3 4 2 -3 2.2 4Z`, SIL), stroke(`M${cx - 11} 46h22`, 0.6, '#6a4a8a'),
    `<circle cx="${cx - 4}" cy="32.5" r="1" fill="#e080ff"/><circle cx="${cx + 4}" cy="32.5" r="1" fill="#e080ff"/>`,
    rivets([[cx + 19, 60], [cx + 19, 74], [cx + 19, 104], [cx + 19, 116]], '#8a6aa8', 0.9),
    path('M120 126q4 -4 10 -2q6 2 10 -1', 'none', 'stroke="#d8c8e0" stroke-width="1.4" opacity=".5"'),
    specks(R, 26, 100, 30, 200, 120, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** B artifact 6: a great iron soul cage hangs by its chain from a gibbet over a misty cliff, wailing violet ghosts pressed against its bars as more souls are drawn in from the graves below. */
export function ab6() {
  const R = rng(93206);
  const cx = 112, top = 30, bot = 98, w = 26;
  const gibbet = 'M26 128V12h6v116ZM26 12h96v5H32ZM32 30l20 -18h6l-24 22Z' + `M${cx - 1} 17h2v4h-2Z`;
  const chain = Array.from({ length: 3 }, (_, i) => `<ellipse cx="${cx}" cy="${22 + i * 3.4}" rx="${i % 2 ? 0.6 : 1.4}" ry="2" fill="none" stroke="${SIL}" stroke-width="1"/>`).join('');
  const bars = Array.from({ length: 7 }, (_, i) => { const k = (i - 3) / 3, x = cx + k * w; return `M${cx} ${top}Q${r1(cx + k * w * 1.1)} ${top + 6} ${r1(x)} ${top + 18}V${bot}`; }).join('') + `M${cx - w} ${top + 40}H${cx + w}M${cx - w} ${top + 18}H${cx + w}`;
  const cage = stroke(bars, 1.8, SIL) + path(`M${cx - w - 3} ${bot}h${2 * w + 6}v5h${-2 * w - 6}Z` + `M${cx - 10} ${bot + 5}h20l-4 5h-12Z` + ring(cx, top - 2, 3), SIL) + `<ellipse cx="${cx}" cy="${top + 18}" rx="${w}" ry="3" fill="none" stroke="${SIL}" stroke-width="1.8"/>`;
  const cliff = 'M-6 146V118Q40 112 80 116Q110 114 132 120L146 146Z';
  return svg(defsB(), [
    rect('url(#sky)'), moon(170, 26, 10, '#e8d8f8', 4), ridge(R, 112, 4, 6, '#22102a'),
    path(cloud(160, 120, 40) + cloud(196, 112, 30), '#6a3a7a', 'opacity=".55" filter="url(#smoke)"'),
    pool('souls', cx, 68, 54, '#a86aff', 0.7),
    ghost(cx - 12, 70, 1.0, -10, '#ecdcff', 1), ghost(cx + 11, 62, 0.9, 12, '#ecdcff', 1), ghost(cx + 2, 86, 0.8, 4, '#ecdcff', 0.95), ghost(cx - 4, 48, 0.7, -6, '#ecdcff', 0.9),
    `<ellipse cx="${cx}" cy="70" rx="22" ry="28" fill="#d8b0ff" opacity=".2" filter="url(#smoke)"/>`,
    g('filter="url(#rim)"', [path(gibbet, SIL), chain, cage, path(cliff, SIL)]),
    stroke(`M${cx - w} ${top + 40}H${cx + w}`, 0.5, '#8a6aa8'),
    ...[[160, 130, -1], [176, 136, -1], [140, 136, -1]].map(([x, y]) => stroke(`M${x} ${y}Q${x - 6} ${y - 20} ${cx + 18} ${bot - 6}`, 0.8, '#d8b0ff', 'opacity=".5" stroke-dasharray="2 2.5"')).join(''),
    ghost(166, 116, 0.45, -30, '#d8c0ff', 0.55), ghost(146, 104, 0.5, -40, '#d8c0ff', 0.6),
    path('M150 132V124a4 4 0 0 1 8 0V132ZM170 136V128a4 4 0 0 1 8 0V136Z', '#1a0c1e'),
    specks(R, 26, 40, 10, 200, 130, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** B artifact 7: a huge necrotic engine of iron and bone with a skull-faced furnace, rib-like pistons and a smokestack belching ghostly violet smoke, tiny hooded cultists feeding it bodies. */
export function ab7() {
  const R = rng(93207);
  const cx = 100, cy = 76;
  const boiler = blobPath(cx, cy, 28) + `M${cx - 36} 110h72v10h-72Z` + `M${cx - 22} 100h44v10h-44Z`;
  const spine = Array.from({ length: 6 }, (_, i) => `M${cx - 5 - (i % 2)} ${cy - 30 - i * 6}h${10 + 2 * (i % 2)}l-1.5 4.6h${-7 + -2 * (i % 2)}Z` + `M${cx - 9} ${cy - 28.5 - i * 6}h18v1.6h-18Z`).join('') + `M${cx - 2} ${cy - 62}h4v36h-4Z` + `M${cx - 6} ${cy - 62}h12v-4h-12Z`;
  const ribs = [0, 1, 2].map((i) => [-1, 1].map((d) => taper([[cx + d * 4, cy - 34 - i * 10, 3], [cx + d * (30 - i * 4), cy - 36 - i * 10, 2.6], [cx + d * (40 - i * 5), cy - 22 - i * 12, 1.8], [cx + d * (38 - i * 5), cy - 8 - i * 12, 0.8]])).join('')).join('');
  const gearL = gear(34, 94, 17, 14, 12, 4), gearR = gear(166, 94, 17, 14, 12, 4);
  const rods = [-1, 1].map((d) => taper([[cx + d * 26, cy + 4, 7], [cx + d * 46, cy + 6, 6]]) + taper([[cx + d * 46, cy + 6, 3], [100 + d * 66 - d * 10, 90, 3]]) + `M${cx + d * 46 - 4} ${cy}h8v12h-8Z`).join('') + 'M28 112h12l3 8H25ZM160 112h12l3 8h-18Z' + taper([[34, 94, 4], [34, 114, 5]]) + taper([[166, 94, 4], [166, 114, 5]]);
  return svg(defsB([[0, '#06020c'], [0.5, '#2e1038'], [1, '#5a2050']]), [
    rect('url(#sky)'), ridge(R, 104, 4, 6, '#22102a'), ground(120, '#120814'),
    path(cloud(cx + 4, 8, 22) + cloud(cx + 28, 2, 16) + cloud(cx - 22, 4, 14), '#9a6ac8', 'opacity=".6" filter="url(#smoke)"'),
    path(cloud(cx, 0, 10), '#c89aff', 'opacity=".5" filter="url(#soft)"'), glowStroke(`M${cx} ${cy - 68}q-6 -6 2 -10q8 -4 0 -10`, 1, '#c86aff', '#f0d8ff'),
    ghost(cx + 22, 14, 0.7, 20, '#e0c8ff', 0.8), ghost(cx - 18, 12, 0.6, -16, '#e0c8ff', 0.7), ghost(cx + 46, 22, 0.5, 30, '#e0c8ff', 0.6),
    pool('fur', cx, cy, 72, '#b04aff', 0.6),
    g('filter="url(#rim)"', [path(spine, SIL), path(ribs, SIL), `<path d="${gearL}" fill="${SIL}" fill-rule="evenodd"/>`, `<path d="${gearR}" fill="${SIL}" fill-rule="evenodd"/>`, path(rods, SIL), path(boiler, SIL)]),
    path(skullD(cx, cy - 8, 3), '#2a1430'), sockets(cx, cy - 8, 3, '#e080ff'),
    `<circle cx="${cx - 7.2}" cy="${cy - 7}" r="6" fill="#c84aff" opacity=".5" filter="url(#glow)"/><circle cx="${cx + 7.2}" cy="${cy - 7}" r="6" fill="#c84aff" opacity=".5" filter="url(#glow)"/>`,
    path(`M${cx - 12} ${cy + 8}h24v8q-12 6 -24 0Z`, 'url(#fire)', 'opacity=".9"'), path(`M${cx - 12} ${cy + 8}h24v8q-12 6 -24 0Z`, '#c84aff', 'opacity=".5"'),
    stroke(`M${cx - 10} ${cy + 8}v7M${cx - 5} ${cy + 8}v9M${cx} ${cy + 8}v9M${cx + 5} ${cy + 8}v9M${cx + 10} ${cy + 8}v7`, 1, SIL),
    stroke(`M${cx - 28} ${cy}A28 28 0 0 1 ${cx + 28} ${cy}`, 0.6, '#8a5ab0', 'opacity=".7"'), rivets(Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return [cx + Math.cos(a) * 25, cy + Math.sin(a) * 25]; }), '#9a7ac0', 0.7),
    circ(34, 94, 2.2, '#c88aff'), circ(166, 94, 2.2, '#c88aff'),
    g('filter="url(#rim)"', [cultist(10, 122, 14, 1), cultist(186, 122, 14, -1), path('M60 120h-12l2 -4h10Z', SIL), cultist(144, 122, 12, -1)]),
    specks(R, 30, 0, 0, 200, 120, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** B artifact 8: a colossal siege engine built of giant bones rolls on bone-spoked wheels toward a tiny castle, a great horned skull as its ram and a spine catapult hurling violet soulfire over an army far below. */
export function ab8() {
  const R = rng(93208);
  const tower = bone(40, 118, 52, 30, 6) + bone(98, 118, 88, 30, 6) + bone(44, 96, 94, 96, 5) + bone(48, 66, 90, 66, 5) + bone(44, 96, 90, 66, 4) + bone(94, 96, 50, 66, 4) + bone(50, 30, 90, 30, 5) + bone(36, 118, 118, 118, 6);
  const ribs = [0, 1, 2].map((i) => taper([[94, 44 + i * 18, 4.4], [112, 38 + i * 18, 4], [122, 48 + i * 18, 3.2], [120, 60 + i * 18, 2], [112, 64 + i * 18, 0.8]])).join('');
  const wheel = (x, y, rr) => ring(x, y, rr) + ring(x, y, rr - 3.4) + spokes(x, y, 2, rr - 2, 8).split('M').filter(Boolean).map((s) => { const [a, b] = s.split('L').map((p) => p.split(' ').map(Number)); return taper([[a[0], a[1], 2], [b[0], b[1], 1.6]]); }).join('') + blobPath(x, y, 3);
  const skullX = 132, skullY = 96;
  const ram = bone(100, 100, 124, 100, 7);
  const arm = taper([[70, 28, 5], [46, 16, 4], [32, 10, 3]]) + blobPath(28, 9, 6) + bone(64, 20, 76, 36, 3);
  const castle = 'M160 118V96h6v-4h3v4h4v-4h3v4h6v22ZM176 118V82h3v-4h3v4h3v-4h3v4h3v36ZM190 118V100h16v18Z';
  return svg(defsB([[0, '#06020c'], [0.45, '#3a1440'], [0.8, '#8a3a5a'], [1, '#c0604a']]), [
    rect('url(#sky)'), pool('burn', 180, 100, 50, '#ff7a4a', 0.5), ridge(R, 112, 3, 6, '#3a1a34'),
    path(cloud(170, 70, 18) + cloud(190, 60, 14), '#5a2a4a', 'opacity=".7" filter="url(#smoke)"'),
    ground(118, '#140816'),
    stroke('M28 6Q100 -14 158 56', 1.2, '#c86aff', 'opacity=".5" stroke-dasharray="3 3"'),
    `<circle cx="160" cy="58" r="10" fill="#c84aff" opacity=".45" filter="url(#glow)"/><circle cx="160" cy="58" r="5" fill="#e8b0ff"/><circle cx="159" cy="57" r="2.2" fill="#ffffff"/>`,
    path('M154 54q-10 -6 -18 -16M156 62q-12 -4 -22 -6', 'none', 'stroke="#c86aff" stroke-width="2" opacity=".5" stroke-linecap="round"'),
    pool('eng', 82, 72, 70, '#a84aff', 0.45),
    g('filter="url(#rim)"', [path(castle, SIL), path(tower + ribs, SIL), path(ram, SIL), path(arm, SIL), stroke('M70 28L60 66M70 28L82 66', 2.4, SIL), `<path d="${wheel(48, 120, 13) + wheel(94, 120, 13)}" fill="${SIL}" fill-rule="evenodd"/>`,
      path(skullD(skullX, skullY - 4, 2.4), SIL), path([-1, 1].map((d) => taper([[skullX + d * 10, skullY - 10, 4], [skullX + d * 20, skullY - 18, 3], [skullX + d * 24, skullY - 30, 1.6], [skullX + d * 20, skullY - 36, 0.6]])).join(''), SIL),
      ...[[146, 134, 10], [156, 136, 10], [166, 134, 9], [176, 136, 10], [186, 134, 9], [196, 136, 10]].map(([x, y, h], i) => warrior(x, y, h, i))]),
    sockets(skullX, skullY - 4, 2.4, '#e080ff'), teeth(skullX, skullY - 4, 2.4, '#6a4a8a'),
    path('M182 86h3v4h-3ZM166 100h3v4h-3Z', '#ffb060'),
    path('M160 96q2 -10 6 -12M178 80q2 -8 6 -10', 'none', 'stroke="#ff8a4a" stroke-width="1.2" opacity=".6"'),
    specks(R, 30, 0, 0, 200, 120, '#e0b0ff', 0.3, 0.9, 0.6),
  ]);
}
