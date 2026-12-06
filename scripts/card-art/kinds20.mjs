// Creature kinds, part 20: Monks, Robots and Spiders, one clear rim-lit creature each.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, moon, pine, blobPath, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, beam, rays, sparkles, bolt, zap, glyph } from './spellkit.mjs';
import { shaft } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const P = (x, y) => `${r1(x)} ${r1(y)}`;
const clipTop = (id, y, kids) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(y + 10)}"/></clipPath><g clip-path="url(#${id})">${kids}</g>`;

/* ------------------------------------------------------------------ monks */

/** A knee-length tunic skirt that flares from the waist, open at the front so the legs show below. */
const tunic = (b, flare = 1, swing = 0) => { const u = b.unit, x = b.head[0], w = b.waistY, k = b.hipY + u * 1.5; return smooth([[x - u * 0.85, w], [x - u * (1.25 + flare * 0.35) + swing * u, k], [x - u * 0.2 + swing * u * 0.6, k - u * 0.35], [x + u * 0.2 + swing * u * 0.6, k - u * 0.35], [x + u * (1.25 + flare * 0.35) + swing * u, k], [x + u * 0.85, w]]); };
/** A cloth sash tied at the waist with two fluttering tails toward dir. */
const sashTails = (b, dir = -1, lift = 0) => { const u = b.unit, x = b.head[0] + dir * u * 0.7, y = b.waistY + u * 0.1; return taper([[x, y, u * 0.4], [x + dir * u * 1.0, y + u * (0.7 - lift), u * 0.32], [x + dir * u * 2.0, y + u * (0.9 - lift * 1.6), u * 0.16]]) + taper([[x, y + u * 0.1, u * 0.34], [x + dir * u * 0.8, y + u * (1.2 - lift * 0.6), u * 0.26], [x + dir * u * 1.5, y + u * (1.7 - lift * 1.2), u * 0.12]]); };
/** A topknot: a small bun on the crown with a short curling tail. */
const topknot = (b, dir = -1) => { const u = b.unit, [hx, hy] = b.head; return blobPath(hx - dir * u * 0.05, hy - u * 0.58, u * 0.26) + taper([[hx - dir * u * 0.05, hy - u * 0.7, u * 0.18], [hx + dir * u * 0.45, hy - u * 0.85, u * 0.14], [hx + dir * u * 0.8, hy - u * 0.55, u * 0.08]]); };
/** A face profile on the round head: brow, nose and chin toward dir. */
const profile = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx + dir * u * 0.2, hy - u * 0.25], [hx + dir * u * 0.5, hy - u * 0.15], [hx + dir * u * 0.56, hy + u * 0.05, 0], [hx + dir * u * 0.44, hy + u * 0.16], [hx + dir * u * 0.42, hy + u * 0.36], [hx + dir * u * 0.2, hy + u * 0.48]]); };
/** Prayer beads hung on the chest, as light dots (drawn outside the rim group). */
const beads = (b, color) => { const u = b.unit, x = b.head[0], y = b.shoulderY; return Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI; return circ(x - Math.cos(t) * u * 0.55, y - u * 0.1 + Math.sin(t) * u * 0.75, u * 0.09, color); }).join(''); };
/** A bamboo stalk: a slender jointed pole with a few leaves near the top. */
const bamboo = (x, base, h, w, fill, lean = 0) => { let d = `M${r1(x - w / 2)} ${base}L${r1(x - w / 2 + lean)} ${r1(base - h)}h${r1(w)}L${r1(x + w / 2)} ${base}Z`; const n = Math.floor(h / 12); for (let i = 1; i < n; i++) { const t = i / n, xx = x + lean * t; d += `M${r1(xx - w * 0.7)} ${r1(base - h * t - 0.6)}h${r1(w * 1.4)}v1.2h${r1(-w * 1.4)}Z`; } for (let i = 0; i < 4; i++) { const t = 0.55 + i * 0.12, xx = x + lean * t, yy = base - h * t, s = i % 2 ? 1 : -1; d += `M${r1(xx)} ${r1(yy)}q${r1(s * 5)} -3 ${r1(s * 12)} 2q${r1(-s * 6)} 0 ${r1(-s * 12)} -2Z`; } return path(d, fill); };
/** A temple roof with upturned eaves over a box hall and pillars. */
const temple = (x, base, w, h, fill) => { const hw = w / 2; return path(`M${r1(x - hw * 0.8)} ${base}V${r1(base - h * 0.55)}H${r1(x + hw * 0.8)}V${base}Z` + `M${r1(x - hw * 1.15)} ${r1(base - h * 0.5)}Q${r1(x - hw * 0.6)} ${r1(base - h * 0.62)} ${r1(x - hw * 0.45)} ${r1(base - h * 0.85)}H${r1(x + hw * 0.45)}Q${r1(x + hw * 0.6)} ${r1(base - h * 0.62)} ${r1(x + hw * 1.15)} ${r1(base - h * 0.5)}Z` + `M${r1(x - hw * 0.5)} ${r1(base - h * 0.83)}V${r1(base - h * 0.92)}Q${r1(x)} ${r1(base - h * 0.98)} ${r1(x + hw * 0.5)} ${r1(base - h * 0.92)}V${r1(base - h * 0.83)}ZM${r1(x - 0.6)} ${r1(base - h * 0.95)}v${r1(-h * 0.12)}h1.2v${r1(h * 0.12)}Z`, fill); };

/** White Monk: a shaven-headed monk sits cross-legged in meditation on the steps of a golden temple at dawn, palms pressed together, a sun disc glowing behind his head and prayer flags overhead. */
export function nmonkw() {
  const R = rng(52001);
  const x = 100, seat = 106, h = 66, u0 = h / 7.5;
  const b = biped({ x, ground: seat + u0 * 3.4, h, build: 1.0, armL: [0.55, 1.35, -0.95, 0.75], armR: [0.55, 1.35, -0.95, 0.75] });
  const u = b.unit, hp = b.hipY;
  const lotus = smooth([[x - u * 2.6, hp + u * 1.15], [x - u * 2.4, hp + u * 0.35], [x - u * 1.2, hp - u * 0.1], [x, hp + u * 0.2], [x + u * 1.2, hp - u * 0.1], [x + u * 2.4, hp + u * 0.35], [x + u * 2.6, hp + u * 1.15], [x + u * 1.2, hp + u * 1.35], [x, hp + u * 1.15], [x - u * 1.2, hp + u * 1.35]]);
  const flags = Array.from({ length: 9 }, (_, i) => { const t = i / 8, fx = 14 + t * 172, fy = 18 + Math.sin(t * Math.PI) * 14; return `M${P(fx - 4, fy)}h8l-4 9Z`; }).join('');
  return svg(defs([[0, '#3a2a54'], [0.45, '#c88a5a'], [0.8, '#f8d890'], [1, '#fff6d8']], '#fff2c4'), [
    rect('url(#sky)'), pool('sun', x, b.head[1] - 2, 70, '#fff0b0', 0.7), circ(x, b.head[1] - 2, 17, '#fff8e0', 'opacity=".85"'), rays(x, b.head[1] - 2, 20, 60, 24, '#fff4c8', 0.7, 0.4),
    ridge(R, 92, 6, 8, '#c49a70', 'opacity=".6"'),
    temple(28, 104, 44, 60, '#5a3a3a'), temple(172, 104, 44, 60, '#5a3a3a'),
    stroke('M6 18Q100 46 194 18', 0.6, '#5a3a3a'), path(flags, '#f8e8c0', 'opacity=".85"'),
    path('M40 108h120v6H40ZM30 114h140v8H30ZM20 122h160v8H20Z', '#8a6040'), path('M40 108h120v1.2H40ZM30 114h140v1.2H30ZM20 122h160v1.2H20Z', '#ffe0a0', 'opacity=".7"'),
    ground(130, '#5a3a2a'),
    path('M60 108c0 -4 3 -6 4 -6s4 2 4 6ZM132 108c0 -4 3 -6 4 -6s4 2 4 6Z', '#3a2418'), pool('c1', 64, 100, 8, '#ffd070', 0.9), pool('c2', 136, 100, 8, '#ffd070', 0.9),
    path('M64 98q-1.4 -2.4 0 -4.6q1.4 2.2 0 4.6ZM136 98q-1.4 -2.4 0 -4.6q1.4 2.2 0 4.6Z', '#fff4c0'),
    g('filter="url(#rim)"', [clipTop('mw', hp + u * 0.3, fig(b)), path(lotus, SIL), path(smooth([[x - u * 1.0, b.shoulderY - u * 0.05], [x + u * 1.15, b.waistY], [x + u * 0.9, b.waistY + u * 0.3], [x - u * 1.1, b.shoulderY + u * 0.5]]), SIL)]),
    stroke(`M${P(x - u * 2.2, hp + u * 0.8)}Q${P(x, hp + u * 0.3)} ${P(x + u * 1.6, hp + u * 1.0)}`, 0.6, '#ffe8b0', 'opacity=".55"'),
    stroke(`M${P(x - u * 1.0, b.shoulderY)}L${P(x + u * 1.0, b.waistY)}`, 0.6, '#ffe8b0', 'opacity=".5"'),
    beads(b, '#ffe8a8'),
    sparkles(R, 6, 40, 30, 160, 90, '#fffbe8', 1.6), specks(R, 30, 0, 0, 200, 110, '#fff4d0', 0.3, 0.9, 0.7),
  ]);
}

/** Blue Monk: a monk with a topknot stands on a sea stack in a storm, his long staff held level above his head with both hands, water spiralling up around its ends. */
export function nmonku() {
  const R = rng(52002);
  const x = 100, gy = 112, h = 62;
  const b = biped({ x, ground: gy, h, build: 0.95, stance: 0.95, armL: [0.9, -0.7, 0.6, -2.1], armR: [0.9, -0.7, 0.6, -2.1] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const st = `M${P(lx - 26, ly - 1)}L${P(rx + 26, ry + 1)}`;
  const swirl = (cx, cy, s) => stroke(`M${P(cx, cy)}q${r1(-6 * s)} ${r1(4 * s)} 0 ${r1(8 * s)}q${r1(8 * s)} ${r1(4 * s)} ${r1(2 * s)} ${r1(14 * s)}q${r1(-8 * s)} ${r1(6 * s)} 0 ${r1(16 * s)}`, 1.4, '#bfeaff', 'opacity=".8"');
  const waves = Array.from({ length: 10 }, () => `M${P(between(R, -10, 190), between(R, 118, 136))}q6 -4 12 0q6 3 12 -1`).join('');
  return svg(defs([[0, '#040c24'], [0.45, '#1a4474'], [0.8, '#5a9ac8'], [1, '#bfe4f8']], '#c8f0ff'), [
    rect('url(#sky)'), pool('st', 100, 40, 90, '#7ab8ff', 0.3),
    path(cloud(30, 20, 34) + cloud(160, 14, 32) + cloud(96, 6, 26), '#0a1a34', 'opacity=".85" filter="url(#soft)"'),
    zap(bolt(24, 14, 14, 74, 52012, 6, 5), 1, '#8ac8ff', '#f0f8ff'),
    path('M-6 110Q60 104 120 108T206 106V146H-6Z', '#143e66'), pool('sea', 100, 118, 90, '#5aa8e0', 0.35),
    path('M168 112L172 84L180 80L186 92L190 112Z', '#0e2a46'),
    path(`M${x - 26} 146L${x - 22} ${gy + 2}L${x - 12} ${gy - 2}L${x + 14} ${gy - 1}L${x + 24} ${gy + 4}L${x + 30} 146Z`, '#0e1a2c', 'stroke="#8ad0ff" stroke-width=".7"'),
    g('filter="url(#rim)"', [fig(b), path(tunic(b, 1.1, -0.3), SIL), path(sashTails(b, -1, 0.6), SIL), path(topknot(b, -1), SIL), path(profile(b, 1), SIL), stroke(st, u * 0.32)]),
    swirl(lx - 26, ly - 6, 0.9), swirl(rx + 24, ry - 4, 0.9),
    path('M-6 124Q40 116 80 124Q120 132 160 122Q186 118 206 124V146H-6Z', '#0b2440'),
    stroke(waves, 0.9, '#cfefff', 'opacity=".6"'),
    path(`M${x - 34} 128q8 -10 16 -2M${x + 20} 128q10 -10 18 -1`, 'none', 'stroke="#eef9ff" stroke-width="1.2" opacity=".8"'),
    specks(R, 40, 0, 0, 200, 120, '#d8f0ff', 0.3, 0.8, 0.5),
  ]);
}

/** Red Monk: a topknotted monk lunges forward and drives a burning fist through the air, his other fist drawn back to his hip, embers swirling off a volcanic mountain pass behind him. */
export function nmonkr() {
  const R = rng(52003);
  const x = 78, gy = 120, h = 64;
  const b = biped({ x, ground: gy, h, build: 1.0, stance: 1.5, armL: [0.9, 1.0, 0.4, 1.6], armR: [2.2, -0.2, 4.6, -0.5] });
  const u = b.unit, [fx, fy] = b.hands.R;
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1e0a'], [0.82, '#e0601a'], [1, '#ffc060']], '#ffd090'), [
    rect('url(#sky)'), pool('sky2', 150, 70, 80, '#ff7a2a', 0.35),
    peaks(R, 100, 26, 56, 5, '#3a0e08'), path('M166 46l8 -6 8 6Z', '#ff8a2a', 'opacity=".8"'), pool('crater', 174, 44, 22, '#ff9a40', 0.8),
    path('M176 46q2 20 10 54h6q-6 -30 -12 -54Z', '#ff7a1a', 'opacity=".8" filter="url(#soft)"'),
    path(cloud(150, 26, 30) + cloud(60, 18, 26), '#2a0a06', 'opacity=".7" filter="url(#smoke)"'),
    ground(gy, '#2a0a06'), path(`M-6 ${gy}Q60 ${gy - 4} 120 ${gy}T206 ${gy - 2}V${gy + 3}H-6Z`, '#5a1a0a'),
    pool('fist', fx + 4, fy, 26, '#ff8a20', 0.95),
    g('filter="url(#rim)"', [fig(b), path(tunic(b, 1.2, -0.4), SIL), path(sashTails(b, -1, 0.3), SIL), path(topknot(b, -1), SIL), path(profile(b, 1), SIL), path(blobPath(fx + 0.8, fy, u * 0.42), SIL)]),
    path(flames(R, 7, fx - 4, fx + 4, fy + 1, 10, 18, 3.4, 5), 'url(#fire)', `transform="rotate(-90 ${fx} ${fy})"`), circ(fx + 1, fy, 5.5, '#ff9a30', 'filter="url(#soft)"'), circ(fx + 1.5, fy, 2.6, '#fff0b0'),
    circ(fx + 1, fy, 2.6, '#ffe8a0', 'filter="url(#soft)"'),
    stroke(`M${P(fx - 18, fy - 7)}h12M${P(fx - 20, fy + 7)}h14`, 0.8, '#ffb060', 'opacity=".6"'),
    specks(R, 50, 0, 0, 200, 120, '#ffb050', 0.4, 1.2, 0.8),
  ]);
}

/** Green Monk: a monk with a topknot swings a long wooden staff in a wide stance on a path through a sunlit bamboo grove, shafts of golden light and falling leaves around him. */
export function nmonkg() {
  const R = rng(52004);
  const x = 100, gy = 122, h = 64;
  const b = biped({ x, ground: gy, h, build: 0.95, stance: 1.2, armL: [-0.2, 1.4, -1.2, 1.9], armR: [1.0, 0.3, 1.6, -1.1] });
  const u = b.unit;
  const ang = (Math.atan2(b.hands.R[1] - b.hands.L[1], b.hands.R[0] - b.hands.L[0]) * 180) / Math.PI, sh = shaft(b.hands.R, ang, 26, 50);
  const leaves = Array.from({ length: 14 }, () => { const lx = between(R, 10, 190), ly = between(R, 20, 116), a = between(R, 0, 180); return `<path d="M0 0q3 -2 6 0q-3 2 -6 0Z" fill="#c8e870" opacity=".8" transform="translate(${r1(lx)} ${r1(ly)}) rotate(${r1(a)})"/>`; }).join('');
  return svg(defs([[0, '#0c2410'], [0.5, '#2e6a28'], [0.82, '#8ab848'], [1, '#e8f0a0']], '#f0ffc0'), [
    rect('url(#sky)'), pool('sun', 130, 30, 80, '#f8f0a0', 0.5),
    beam(150, -10, 120, 140, 6, 16, '#fff8c0', 0.18), beam(70, -10, 50, 140, 4, 12, '#fff8c0', 0.14),
    bamboo(12, 126, 140, 5, '#2a5a22'), bamboo(36, 126, 150, 4, '#2a5a22', 4), bamboo(166, 126, 150, 5, '#2a5a22', -3), bamboo(186, 126, 140, 4, '#2a5a22'),
    bamboo(56, 124, 150, 3.4, '#1a3a16', -2), bamboo(146, 124, 150, 3.4, '#1a3a16', 2), bamboo(24, 126, 150, 6, '#102a10', -2), bamboo(178, 126, 150, 6, '#102a10', 3),
    ground(gy, '#1a3412'), path(`M60 146L90 ${gy}h20L140 146Z`, '#4a6a2a', 'opacity=".7"'),
    g('filter="url(#rim)"', [fig(b), path(tunic(b, 1.1, 0.2), SIL), path(sashTails(b, -1, 0.2), SIL), path(topknot(b, -1), SIL), path(profile(b, 1), SIL), stroke(sh.d, u * 0.3)]),
    stroke(`M${P(sh.top[0] + 6, sh.top[1] + 10)}Q${P(sh.top[0] + 18, sh.top[1] + 26)} ${P(sh.top[0] + 14, sh.top[1] + 44)}`, 1, '#f0ffc0', 'opacity=".5"'),
    leaves, specks(R, 30, 0, 0, 200, 120, '#f8ffc0', 0.3, 0.9, 0.7),
  ]);
}

/** Multicolor Monk: a monk leaps into a flying kick above a cliff-top temple, the sky behind him split between golden sunrise on one side and a blue moonlit sea on the other. */
export function nmonkm() {
  const R = rng(52005);
  const x = 96, gy = 92, h = 58;
  const b = biped({ x, ground: gy, h, build: 0.95, armL: [1.0, 0.3, 1.9, -0.4], armR: [0.7, 0.8, 1.1, -0.1] });
  const u = b.unit, hp = b.hipY;
  const kick = taper([[x + u * 0.3, hp, u * 0.82], [x + u * 1.9, hp - u * 0.35, u * 0.7], [x + u * 3.5, hp - u * 0.9, u * 0.5]]) + smooth([[x + u * 3.3, hp - u * 1.25], [x + u * 4.2, hp - u * 1.4], [x + u * 4.35, hp - u * 0.9, 0], [x + u * 3.5, hp - u * 0.55]]);
  const tuck = taper([[x - u * 0.3, hp, u * 0.82], [x - u * 0.5, hp + u * 1.6, u * 0.7], [x - u * 2.1, hp + u * 1.3, u * 0.5]]) + smooth([[x - u * 2.0, hp + u * 0.9], [x - u * 2.6, hp + u * 1.0], [x - u * 2.5, hp + u * 1.7, 0], [x - u * 2.0, hp + u * 1.7]]);
  const skirt = smooth([[x - u * 0.85, b.waistY], [x - u * 1.9, hp + u * 1.1], [x - u * 0.6, hp + u * 0.7], [x + u * 0.9, hp + u * 0.2], [x + u * 2.0, hp - u * 0.1, 0], [x + u * 0.85, b.waistY]]);
  return svg(defs([[0, '#0a1a3a'], [0.55, '#3a6aa8'], [1, '#d8e8f8']], '#fff0c8', [lin('gold', [[0, '#5a2a3a'], [0.5, '#e8904a'], [1, '#ffe8a0']]), rimFilter('rimB', '#c8ecff', 0, -1)]), [
    rect('url(#sky)'), path('M-6 -6H96L60 146H-6Z', 'url(#gold)'), pool('sunL', 26, 70, 70, '#fff0a0', 0.6), circ(26, 74, 13, '#fff6d0', 'opacity=".9"'), rays(26, 74, 16, 50, 18, '#fff0b0', 0.6, 0.45),
    pool('moonR', 166, 34, 50, '#bfe4ff', 0.5), moon(166, 34, 10, '#eef8ff', 3),
    path('M98 110Q140 104 206 108V146H70Z', '#1a3e6a'), stroke('M110 118q8 -3 16 0M140 114q8 -3 16 0M170 120q8 -3 16 0', 0.8, '#cfefff', 'opacity=".7"'),
    path('M-6 112Q30 104 60 106T110 112V146H-6Z', '#8a5a3a'),
    path('M-6 146V120L30 112L70 114L104 126L112 146Z', '#2a1a20'),
    temple(46, 114, 36, 40, '#2a1a20'),
    path(`M${x - 18} 128a20 3 0 1 0 40 0a20 3 0 1 0 -40 0Z`, '#000', 'opacity=".35"'),
    g('filter="url(#rim)"', [clipTop('mm', hp + u * 0.2, fig(b)), path(kick + tuck, SIL), path(skirt, SIL), path(sashTails(b, -1, 0.9), SIL), path(topknot(b, -1), SIL), path(profile(b, 1), SIL)]),
    stroke(`M${P(x + u * 4.4, hp - u * 1.1)}m6 -4l8 -3M${P(x + u * 4.4, hp - u * 0.8)}m7 0h9M${P(x + u * 4.4, hp - u * 0.5)}m6 4l8 3`, 0.9, '#ffffff', 'opacity=".8"'),
    stroke(`M${P(x - 30, hp - 10)}q-10 2 -20 0M${P(x - 28, hp)}q-12 2 -24 0`, 0.7, '#ffe8b0', 'opacity=".5"'),
    sparkles(R, 5, 4, 20, 90, 100, '#fff8d0', 1.6), sparkles(R, 5, 110, 10, 196, 100, '#e8f8ff', 1.4), specks(R, 26, 0, 0, 200, 110, '#ffffff', 0.3, 0.8, 0.5),
  ]);
}

/* ------------------------------------------------------------------ robots */

/** A rounded rectangle path. */
const rr = (x, y, w, h, r) => `M${P(x + r, y)}H${r1(x + w - r)}Q${P(x + w, y)} ${P(x + w, y + r)}V${r1(y + h - r)}Q${P(x + w, y + h)} ${P(x + w - r, y + h)}H${r1(x + r)}Q${P(x, y + h)} ${P(x, y + h - r)}V${r1(y + r)}Q${P(x, y)} ${P(x + r, y)}Z`;
/**
 * An original robot standing with its feet at (x, gy), about 70*s tall. Local units: feet at 0, head near -68.
 * o: { head: 'visor'|'box'|'lens', chest: 'plate'|'box'|'furnace', bulk, stance, step, armL/armR: [elbow dx, dy, hand dx, dy] from the shoulder (local units, +x outward), handL/handR: 'claw'|'fist'|'none' }
 * Returns { body (inside the rim group), at(lx, ly) -> world point, hands: {L, R}, headC, chestC }.
 */
const robot = (x, gy, s, o = {}) => {
  const k = o.bulk ?? 1, st = o.stance ?? 1, step = o.step ?? 0;
  const at = (lx, ly) => [x + lx * s, gy + ly * s];
  const T = (pts) => taper(pts.map(([lx, ly, w]) => [...at(lx, ly), w * s]));
  const B = (lx, ly, r) => blobPath(...at(lx, ly), r * s);
  const RR = (lx, ly, w, h, r) => rr(...at(lx, ly), w * s, h * s, r * s);
  const parts = [];
  // legs
  [-1, 1].forEach((d) => {
    const hip = [d * 4.5 * k, -30], knee = [d * (5.5 * k + 2 * st) + (d > 0 ? step : -step) * 0.6 + 1.5, -16], ank = [d * (6 * k + 4 * st) + (d > 0 ? step : -step), -3.5];
    parts.push(T([[...hip, 5 * k], [...knee, 4 * k]]), T([[...knee, 3.6 * k], [...ank, 3 * k]]), B(...knee, 2.8 * k), B(...ank, 2 * k), RR(ank[0] - 4 * k, -3.6, 8 * k + 1.5, 3.6, 1.2));
  });
  parts.push(RR(-7 * k, -35, 14 * k, 7, 2), RR(-3 * k, -42, 6 * k, 8, 1));
  const chest = o.chest ?? 'plate';
  if (chest === 'box') parts.push(RR(-11 * k, -62, 22 * k, 21, 2));
  else if (chest === 'furnace') parts.push(smooth([[-14 * k, -62], [14 * k, -62], [15 * k, -52], [10 * k, -40], [-10 * k, -40], [-15 * k, -52]].map(([a, bb, t]) => [...at(a, bb), t])));
  else parts.push(smooth([[-12 * k, -61], [12 * k, -61], [13 * k, -56, 0], [8 * k, -42], [-8 * k, -42], [-13 * k, -56, 0]].map(([a, bb, t]) => [...at(a, bb), t])));
  // arms
  const hands = {};
  [['L', -1], ['R', 1]].forEach(([nm, d]) => {
    const sp = o['arm' + nm] ?? [2, 9, 3, 18];
    const S0 = [d * 13.5 * k, -57], E = [S0[0] + d * sp[0], S0[1] + sp[1]], Hh = [S0[0] + d * sp[2], S0[1] + sp[3]];
    parts.push(B(...S0, 4 * k), T([[...S0, 3.8 * k], [...E, 3.2 * k]]), T([[...E, 3 * k], [...Hh, 2.6 * k]]), B(...E, 2.4 * k));
    const hk = o['hand' + nm] ?? 'claw';
    if (hk === 'fist') parts.push(B(...Hh, 2.8 * k));
    else if (hk === 'claw') { const ax = Hh[0] - E[0], ay = Hh[1] - E[1], n = Math.hypot(ax, ay) || 1, ux = ax / n, uy = ay / n; parts.push(B(...Hh, 2.2 * k), T([[Hh[0], Hh[1], 1.5], [Hh[0] + ux * 4 - uy * 1.8, Hh[1] + uy * 4 + ux * 1.8, 0.8]]), T([[Hh[0], Hh[1], 1.5], [Hh[0] + ux * 4 + uy * 1.8, Hh[1] + uy * 4 - ux * 1.8, 0.8]])); }
    hands[nm] = at(...Hh);
  });
  // neck and head
  parts.push(RR(-2, -66, 4, 6, 0.8));
  const hd = o.head ?? 'visor';
  if (hd === 'box') parts.push(RR(-6, -76, 12, 11, 1.6), T([[3, -76, 0.8], [5, -84, 0.6]]), B(5, -85, 1.2));
  else if (hd === 'lens') parts.push(smooth([[-6, -64], [-6.5, -71], [-3, -76], [3, -76], [6.5, -71], [6, -64]].map(([a, bb]) => at(a, bb))), T([[-3, -75, 0.8], [-6, -82, 0.5]]), T([[3, -75, 0.8], [6, -82, 0.5]]));
  else parts.push(smooth([[-5.5, -64], [-6, -71], [-2.5, -76.5], [2.5, -76.5], [6, -71], [5.5, -64]].map(([a, bb]) => at(a, bb))), T([[0, -76, 1.6], [-1, -79, 0.5]]));
  return { body: solid(parts.join('')), at, hands, s };
};
/** Small glowing lights at local robot points: [lx, ly, r]. */
const lights = (bot, pts, color, core = '#ffffff') => pts.map(([lx, ly, rr2]) => { const [px, py] = bot.at(lx, ly); return circ(px, py, rr2 * bot.s * 2.4, color, 'opacity=".55" filter="url(#glow)"') + circ(px, py, rr2 * bot.s, core); }).join('');
/** Glowing seam lines at local robot coordinates (a path in local units). */
const seams = (bot, segs, color, w = 0.6, op = 0.7) => stroke(segs.map(([a, b2, c, d]) => `M${P(...bot.at(a, b2))}L${P(...bot.at(c, d))}`).join(''), w, color, `opacity="${op}"`);
/** A fluted column with a base and capital. */
const column = (x, top, base, w, fill) => path(`M${r1(x - w / 2)} ${base}V${top}H${r1(x + w / 2)}V${base}ZM${r1(x - w * 0.7)} ${top}h${r1(w * 1.4)}v4h${r1(-w * 1.4)}ZM${r1(x - w * 0.7)} ${r1(base - 4)}h${r1(w * 1.4)}v4h${r1(-w * 1.4)}Z`, fill);
/** A gear outline: a toothed ring. */
const gear = (cx, cy, r, n, fill, a0 = 0) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = a0 + (i / (n * 2)) * Math.PI * 2, rr2 = i % 2 ? r : r * 1.18; d += `${i ? 'L' : 'M'}${P(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2)}L${P(cx + Math.cos(a + Math.PI / n) * rr2, cy + Math.sin(a + Math.PI / n) * rr2)}`; } return path(d + 'Z' + blobPath(cx, cy, r * 0.45), fill, 'fill-rule="evenodd"'); };

/** White Robot: a tall, sleek guardian robot of white enamel stands watch in a sunlit marble hall, a spear planted beside it and a round shield on its arm, a golden core glowing in its chest. */
export function nrobotw() {
  const R = rng(52006);
  const bot = robot(100, 124, 1.35, { head: 'visor', chest: 'plate', bulk: 0.95, stance: 0.6, armL: [1.5, 9, 1, 17], armR: [3, 8, 5, 14], handR: 'fist', handL: 'fist' });
  const [sx, sy] = bot.hands.R, [lx, ly] = bot.hands.L;
  const shield = blobPath(lx - 4, ly - 4, 12);
  return svg(defs([[0, '#5a4a6a'], [0.45, '#c8a878'], [0.8, '#f8e4b0'], [1, '#fff8e8']], '#fff2c8'), [
    rect('url(#sky)'), pool('win', 100, 30, 80, '#fff4c8', 0.6),
    path('M74 54V22Q100 0 126 22V54Z', '#fff8e0', 'opacity=".55"'), beam(100, 30, 100, 140, 14, 36, '#fff6d0', 0.22),
    column(18, 10, 124, 12, '#8a7058'), column(52, 14, 124, 10, '#a08868'), column(148, 14, 124, 10, '#a08868'), column(182, 10, 124, 12, '#8a7058'),
    path('M64 16h8v34l-4 -4l-4 4ZM128 16h8v34l-4 -4l-4 4Z', '#f0e0b8', 'opacity=".85"'),
    ground(124, '#6a5440'), path('M-6 124H206V126H-6Z', '#ffe8b0', 'opacity=".5"'), path('M40 146L80 124M100 146V124M160 146L120 124', 'none', 'stroke="#ffe8b0" stroke-width=".5" opacity=".4"'),
    g('filter="url(#rim)"', [bot.body, stroke(`M${P(sx, 124)}L${P(sx, sy - 52)}`, 1.8), path(`M${P(sx - 3, sy - 52)}L${P(sx, sy - 64)}L${P(sx + 3, sy - 52)}Z`, SIL), path(shield, SIL)]),
    circ(lx - 4, ly - 4, 8, 'none', 'stroke="#ffe8a0" stroke-width=".8" opacity=".8"'), circ(lx - 4, ly - 4, 2, '#ffe8a0'),
    seams(bot, [[-6, -71.5, 6, -71.5]], '#ffe070', 1.6, 0.9), seams(bot, [[-6, -71.5, 6, -71.5]], '#fffbe8', 0.6, 1),
    seams(bot, [[-10, -58, 10, -58], [0, -58, 0, -44], [-7, -33, 7, -33]], '#ffe8a8', 0.5, 0.6),
    lights(bot, [[0, -53, 2]], '#ffd060', '#fff8d8'), lights(bot, [[-13.5, -57, 0.7], [13.5, -57, 0.7]], '#ffd060', '#fff4c8'),
    sparkles(R, 5, 30, 20, 170, 100, '#fffbe8', 1.5), specks(R, 30, 0, 0, 200, 120, '#fff4d0', 0.3, 0.9, 0.6),
  ]);
}

/** Blue Robot: a slender robot with a domed head and antennae stands on a sea cliff at dusk, one hand raised to project a glowing blue chart of runes while a scanning beam from its eye sweeps the stormy sea. */
export function nrobotu() {
  const R = rng(52007);
  const bot = robot(84, 118, 1.25, { head: 'lens', chest: 'plate', bulk: 0.85, stance: 0.7, armL: [1, 9, 2, 18], armR: [5, -2, 9, -12], handR: 'claw' });
  const [hx, hy] = bot.hands.R, [ex, ey] = bot.at(3, -71);
  return svg(defs([[0, '#040a20'], [0.5, '#16386a'], [0.82, '#3a7ab0'], [1, '#90c8e8']], '#bfeaff'), [
    rect('url(#sky)'), path(cloud(150, 18, 36) + cloud(60, 10, 30), '#0a1830', 'opacity=".8" filter="url(#soft)"'),
    zap(bolt(176, 8, 190, 70, 52017, 6, 5), 0.9, '#8ac8ff', '#f0f8ff'),
    path('M-6 102Q80 96 206 100V146H-6Z', '#143a62'), pool('sea', 150, 110, 70, '#5aa8e0', 0.35),
    stroke('M110 110q8 -3 16 0M150 106q8 -3 16 0M170 118q8 -3 16 0M130 124q8 -3 16 0', 0.8, '#cfefff', 'opacity=".6"'),
    path(`M${P(ex, ey)}L206 96L206 118Z`, '#bfeaff', 'opacity=".22"'), pool('scan', 196, 106, 18, '#bfeaff', 0.6),
    path('M-6 146V112Q20 108 60 116L110 118L124 146Z', '#0a1426', 'stroke="#8ad0ff" stroke-width=".6"'),
    `<g filter="url(#glow)" opacity=".7">${glyph(hx + 4, hy - 14, 13, '#8ad8ff', 8)}</g>`, glyph(hx + 4, hy - 14, 13, '#d8f4ff', 8), pool('holo', hx + 4, hy - 14, 18, '#6ac8ff', 0.4),
    beam(hx, hy - 2, hx + 4, hy - 14, 1, 8, '#9ae0ff', 0.25),
    g('filter="url(#rim)"', [bot.body]),
    lights(bot, [[3, -71, 2.2]], '#6ad8ff', '#f0fcff'), lights(bot, [[-6, -82, 0.8], [6, -82, 0.8], [0, -52, 1.4]], '#6ad8ff', '#e8faff'),
    seams(bot, [[-9, -58, 9, -58], [-6, -45, 6, -45], [-6, -33, 6, -33]], '#9ae0ff', 0.5, 0.6),
    specks(R, 40, 0, 0, 200, 120, '#d8f0ff', 0.3, 0.8, 0.5),
  ]);
}

/** Red Robot: a hulking forge robot with a glowing furnace in its chest raises a hammer-fist over an anvil and a white-hot bar, smoke and fire pouring from its shoulder stacks in a volcanic foundry. */
export function nrobotr() {
  const R = rng(52008);
  const bot = robot(88, 124, 1.25, { head: 'box', chest: 'furnace', bulk: 1.3, stance: 1.0, armL: [3, 9, 9, 16], armR: [6, -6, 4, -18], handR: 'fist', handL: 'claw' });
  const [hx, hy] = bot.hands.R;
  const stacks = [bot.at(-12, -62), bot.at(10, -62)];
  const hm = rr(hx - 8, hy - 9, 16, 10, 1.5) + `M${P(hx - 1.6, hy)}h3.2v4h-3.2Z`;
  return svg(defs([[0, '#140404'], [0.5, '#5a1608'], [0.82, '#c0461a'], [1, '#ffa040']], '#ffc890'), [
    rect('url(#sky)'), peaks(R, 96, 20, 50, 5, '#2a0806'), pool('lava', 160, 100, 60, '#ff6a1a', 0.5),
    path('M120 100q20 -6 40 0t46 -2V146H120Z', '#ff6a1a', 'opacity=".55" filter="url(#soft)"'),
    path('M-6 40h40v84h-40ZM6 40l8 -20h12l8 20Z', '#1a0604'), pool('door', 14, 84, 24, '#ff7a2a', 0.5), path('M2 70h24v30H2Z', '#ff8a30', 'opacity=".6"'),
    ground(124, '#1e0806'),
    stacks.map(([sx, sy], i) => path(flames(rng(52080 + i), 4, sx - 2, sx + 6, sy - 6, 8, 16, 2, 4), 'url(#fire)')).join(''),
    path(cloud(stacks[0][0], stacks[0][1] - 26, 16) + cloud(stacks[1][0] + 6, stacks[1][1] - 30, 18), '#3a1410', 'opacity=".7" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [bot.body, solid(rr(stacks[0][0] - 2, stacks[0][1] - 8, 6, 9, 1) + rr(stacks[1][0], stacks[1][1] - 8, 6, 9, 1) + hm), solid('M126 124l4 -8h-6v-8h34v8h-6l4 8Z')]),
    path(rr(...bot.at(-9, -57), 18 * 1.25, 11 * 1.25, 2), '#ff7a1a', 'filter="url(#soft)"'), path(rr(...bot.at(-8, -56), 16 * 1.25, 9 * 1.25, 1.5), '#ffc060'),
    stroke([0, 1, 2, 3].map((i) => `M${P(...bot.at(-7 + i * 4.5, -55.5))}V${r1(bot.at(0, -48)[1])}`).join(''), 1.4, '#3a0e04'),
    lights(bot, [[-2.5, -72, 1], [2.5, -72, 1]], '#ff8a30', '#fff0c0'),
    path('M128 107h28v2.5h-28Z', '#fff0a0'), pool('bar', 142, 107, 14, '#ffb040', 0.8),
    sparkles(R, 10, 120, 80, 170, 108, '#ffe080', 1.6), specks(R, 50, 0, 0, 200, 120, '#ffb050', 0.4, 1.1, 0.8),
  ]);
}

/** Colorless Robot: a boxy riveted walker robot with one round lens eye and a whip antenna trudges through grey ruins of a fallen city, broken gears half-buried in the rubble under pale light. */
export function nrobotc() {
  const R = rng(52009);
  const bot = robot(98, 124, 1.25, { head: 'box', chest: 'box', bulk: 1.1, stance: 0.6, step: 4, armL: [1, 9, -1, 18], armR: [3, 8, 6, 16] });
  const ruin = (x, w, h, fill) => path(`M${x} 124V${124 - h}l${r1(w * 0.3)} -6l${r1(w * 0.2)} 8l${r1(w * 0.25)} -4l${r1(w * 0.25)} 6V124Z`, fill) + path(Array.from({ length: Math.floor(h / 16) }, (_, i) => `M${r1(x + w * 0.25)} ${124 - h + 10 + i * 16}h${r1(w * 0.18)}v8h${r1(-w * 0.18)}ZM${r1(x + w * 0.58)} ${124 - h + 10 + i * 16}h${r1(w * 0.18)}v8h${r1(-w * 0.18)}Z`).join(''), '#c8ccd4', 'opacity=".35"');
  const rivets = [[-9, -60], [9, -60], [-9, -43], [9, -43], [-5, -74], [5, -74]];
  return svg(defs([[0, '#2a2e38'], [0.55, '#6a7080'], [0.85, '#b8bcc8'], [1, '#e8eaf0']], '#eef2ff'), [
    rect('url(#sky)'), pool('pale', 140, 30, 70, '#f4f6ff', 0.5), circ(140, 30, 10, '#f8f8ff', 'opacity=".7"'),
    ruin(6, 34, 90, '#4a4e5a'), ruin(150, 30, 70, '#4a4e5a'), ruin(180, 26, 96, '#3a3e48'), ruin(40, 24, 54, '#3a3e48'),
    path(cloud(70, 30, 40) + cloud(170, 50, 30), '#8a90a0', 'opacity=".35" filter="url(#smoke)"'),
    ground(124, '#2e323c'), path('M-6 124Q30 116 60 122T120 120T206 122V128H-6Z', '#3e424e'),
    gear(40, 124, 12, 9, '#1e2028'), gear(162, 126, 9, 8, '#1e2028', 0.3),
    g('filter="url(#rim)"', [bot.body]),
    lights(bot, [[0, -70.5, 2.6]], '#c8e0ff', '#ffffff'), circ(...bot.at(0, -70.5), 4.2, 'none', 'stroke="#c8d0e0" stroke-width=".6"'),
    lights(bot, [[5, -85, 0.8], [-6, -55, 0.6], [-3, -55, 0.6]], '#ff6a4a', '#ffd0c0'),
    rivets.map(([a, b2]) => circ(...bot.at(a, b2), 0.6, '#d8dce8', 'opacity=".8"')).join(''),
    seams(bot, [[-11, -48, 11, -48], [0, -62, 0, -48]], '#d8dce8', 0.5, 0.5),
    specks(R, 40, 0, 0, 200, 124, '#e8ecf8', 0.3, 0.8, 0.5),
  ]);
}

/** Multicolor Robot: a sleek robot plants its feet on a crag between a blue storm sea and a red volcano and holds its hands apart as crackling lightning arcs between them, its eyes and chest blazing. */
export function nrobotm() {
  const R = rng(52010);
  const bot = robot(100, 120, 1.25, { head: 'visor', chest: 'plate', bulk: 1.0, stance: 1.2, armL: [7, -8, 9, -24], armR: [7, -8, 9, -24], handL: 'claw', handR: 'claw' });
  const [lx, ly] = bot.hands.L, [rx, ry] = bot.hands.R;
  const arc = bolt(lx - 2, ly, rx + 2, ry, 52020, 9, 7) ;
  const arc2 = bolt(lx - 2, ly, rx + 2, ry, 52021, 7, 9);
  return svg(defs([[0, '#060c26'], [0.55, '#1e4a80'], [1, '#7ab8e0']], '#f0e8ff', [lin('fire2', [[0, '#1a0404'], [0.55, '#8a200a'], [1, '#ff9a40']])]), [
    rect('url(#sky)'), path('M110 -6H206V146H80Z', 'url(#fire2)'),
    path(cloud(30, 16, 30) + cloud(70, 8, 22), '#0a1830', 'opacity=".8" filter="url(#soft)"'), zap(bolt(20, 6, 10, 60, 52022, 5, 5), 0.9, '#8ac8ff', '#f0f8ff'),
    path('M-6 100Q40 96 90 100V146H-6Z', '#123a62'), stroke('M6 108q8 -3 16 0M30 116q8 -3 16 0M54 106q8 -3 16 0', 0.8, '#cfefff', 'opacity=".6"'),
    path('M130 100L160 52L172 50L200 100Z', '#2a0806'), pool('vol', 166, 50, 26, '#ff8a30', 0.8), path('M166 52q-4 20 -14 48h5q8 -26 11 -48Z', '#ff7a1a', 'opacity=".8" filter="url(#soft)"'),
    path(cloud(166, 30, 20), '#3a1410', 'opacity=".6" filter="url(#smoke)"'),
    path('M110 100Q160 96 206 100V146H110Z', '#2a0a06'),
    path('M50 146L60 122L80 116L120 116L140 122L150 146Z', '#14121c', 'stroke="#d8c8ff" stroke-width=".6"'),
    pool('arcg', 100, ly - 6, 50, '#c8b0ff', 0.4),
    g('filter="url(#rim)"', [bot.body]),
    `<g transform="translate(0 -4)">${zap(arc, 1.2, '#8ac8ff', '#ffffff')}${zap(arc2, 0.8, '#ff9a5a', '#fff0e0')}</g>`,
    zap(`M${P(lx, ly)}L${P(lx - 1, ly - 6)}`, 0.8, '#8ac8ff', '#ffffff'), zap(`M${P(rx, ry)}L${P(rx + 1, ry - 6)}`, 0.8, '#ff9a5a', '#ffffff'),
    seams(bot, [[-6, -71.5, 6, -71.5]], '#d8c8ff', 1.6, 0.9), seams(bot, [[-6, -71.5, 6, -71.5]], '#ffffff', 0.6, 1),
    lights(bot, [[0, -53, 2]], '#c8b0ff', '#ffffff'),
    specks(R, 24, 0, 0, 100, 110, '#d8f0ff', 0.3, 0.8, 0.5), specks(R, 24, 100, 0, 200, 110, '#ffb050', 0.3, 1, 0.7),
  ]);
}

/* ------------------------------------------------------------------ spiders */

/** A jointed spider leg from base through a high knee to a foot: tapered femur, tibia and a fine tip. */
const sLeg = (b0, kn, ft, w) => { const mid = [kn[0] + (ft[0] - kn[0]) * 0.55, kn[1] + (ft[1] - kn[1]) * 0.5]; return taper([[...b0, w], [...kn, w * 0.78]]) + taper([[...kn, w * 0.72], [...mid, w * 0.55], [...ft, w * 0.18]]) + blobPath(...kn, w * 0.48); };
/** Spider fangs: two pale curved hooks below the jaws (drawn outside the rim group). */
const fangPair = (x, y, s, color = '#f0e8d8', dx = 1) => [-1, 1].map((k) => path(`M${P(x + k * 2 * s, y)}q${r1(k * 1.6 * s)} ${r1(2.5 * s)} ${r1(k * 0.2 * s)} ${r1(5 * s)}q${r1(-k * 0.2 * s)} ${r1(-2.4 * s)} ${r1(-k * 1.2 * s)} ${r1(-4.4 * s)}Z`, color)).join('');
/** A cobweb: radial threads and looping spiral strands. */
const web = (cx, cy, r, color, op = 0.5, n = 10) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; d += `M${P(cx, cy)}L${P(cx + Math.cos(a) * r, cy + Math.sin(a) * r)}`; } for (let k = 1; k <= 5; k++) { const rr2 = (r * k) / 5.4; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2; d += `M${P(cx + Math.cos(a0) * rr2, cy + Math.sin(a0) * rr2)}Q${P(cx + Math.cos(am) * rr2 * 0.86, cy + Math.sin(am) * rr2 * 0.86)} ${P(cx + Math.cos(a1) * rr2, cy + Math.sin(a1) * rr2)}`; } } return stroke(d, 0.45, color, `opacity="${op}"`); };
/** A jungle tree with a branching trunk and a ragged leafy canopy. */
const jungleTree = (R, x, base, h, fill) => { const t = taper([[x, base, h * 0.1], [x + 2, base - h * 0.6, h * 0.06], [x - 2, base - h * 0.8, h * 0.04]]) + taper([[x + 1, base - h * 0.55, h * 0.04], [x + h * 0.25, base - h * 0.8, h * 0.02]]) + taper([[x, base - h * 0.6, h * 0.035], [x - h * 0.22, base - h * 0.78, h * 0.02]]); let c = ''; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; c += blobPath(x + Math.cos(a) * h * 0.22, base - h * 0.85 + Math.sin(a) * h * 0.1, h * between(R, 0.09, 0.14)); } return path(t + c, fill); };

/** Green Spider: a giant hairy spider prowls through a sunlit jungle on eight long jointed legs, its bulbous abdomen raised, fangs bared and eye cluster glowing, a great web strung between the trees behind it. */
export function nspiderg() {
  const R = rng(52011);
  const cx = 116, cy = 98;
  const ceph = smooth([[cx - 12, cy + 2], [cx - 9, cy - 7], [cx + 2, cy - 9], [cx + 11, cy - 5], [cx + 14, cy + 2], [cx + 8, cy + 8], [cx - 6, cy + 8]]);
  const abd = smooth([[cx - 12, cy - 2], [cx - 20, cy - 18], [cx - 38, cy - 24], [cx - 56, cy - 16], [cx - 60, cy - 2], [cx - 50, cy + 10], [cx - 30, cy + 10], [cx - 16, cy + 6]]);
  const near = [[[cx + 8, cy + 4], [cx + 30, cy - 26], [cx + 62, cy + 26]], [[cx + 4, cy + 6], [cx + 18, cy - 30], [cx + 36, cy + 28]], [[cx - 2, cy + 6], [cx - 14, cy - 28], [cx - 30, cy + 28]], [[cx - 8, cy + 4], [cx - 40, cy - 30], [cx - 74, cy + 26]]];
  const far = [[[cx + 8, cy + 2], [cx + 40, cy - 18], [cx + 76, cy + 20]], [[cx + 4, cy + 2], [cx + 26, cy - 24], [cx + 48, cy + 22]], [[cx - 2, cy + 2], [cx - 6, cy - 24], [cx - 18, cy + 22]], [[cx - 8, cy + 2], [cx - 30, cy - 22], [cx - 60, cy + 20]]];
  const palps = taper([[cx + 11, cy + 4, 2.4], [cx + 18, cy - 2, 1.8], [cx + 21, cy + 6, 1.2]]);
  const hairs = stroke(Array.from({ length: 24 }, () => { const a = between(R, Math.PI * 1.05, Math.PI * 1.95), rr2 = between(R, 0.85, 1); return `M${P(cx - 38 + Math.cos(a) * 22 * rr2, cy - 7 + Math.sin(a) * 17 * rr2)}l${r1(Math.cos(a) * 2.4)} ${r1(Math.sin(a) * 2.4)}`; }).join(''), 0.6, SIL);
  return svg(defs([[0, '#0c2410'], [0.5, '#2e6a28'], [0.82, '#9ac050'], [1, '#f0f0a8']], '#f0ffb0'), [
    rect('url(#sky)'), pool('sun', 140, 26, 80, '#f8f0a0', 0.55),
    beam(160, -10, 140, 140, 6, 18, '#fff8c0', 0.16),
    jungleTree(R, 18, 126, 130, '#1a3a16'), jungleTree(R, 186, 126, 120, '#1a3a16'), jungleTree(R, 60, 120, 80, '#2a5a22'),
    web(100, 46, 46, '#f8ffd8', 0.5, 12), stroke('M18 40L60 20M182 40L140 16M100 0V6', 0.5, '#f8ffd8', 'opacity=".5"'),
    ground(124, '#1a3412'), path('M-6 124Q50 118 100 122T206 120V128H-6Z', '#2a4a1a'),
    path('M30 128q6 -10 12 0M150 130q6 -12 12 0M170 126q4 -8 8 0', '#0c1c08'),
    g('filter="url(#rim)"', [solid(far.map(([a, k, f]) => sLeg(a, k, f, 3.4)).join(''), '#141418'), solid(abd + ceph + palps + near.map(([a, k, f]) => sLeg(a, k, f, 3.8)).join('')), hairs]),
    path(`M${P(cx - 46, cy - 14)}l4 -3l4 3l-4 3ZM${P(cx - 36, cy - 18)}l4 -3l4 3l-4 3ZM${P(cx - 26, cy - 14)}l4 -3l4 3l-4 3Z`, '#c8e070', 'opacity=".55"'),
    fangPair(cx + 13, cy + 6, 1.2),
    [[cx + 8, cy - 4, 1.2], [cx + 11, cy - 3, 1], [cx + 6, cy - 6, 0.8], [cx + 10, cy - 6.5, 0.8], [cx + 13, cy - 1.5, 0.7]].map(([a, b2, r]) => circ(a, b2, r * 2.4, '#e8ff60', 'opacity=".4" filter="url(#glow)"') + circ(a, b2, r, '#f4ffa0')).join(''),
    specks(R, 30, 0, 0, 200, 120, '#f8ffc0', 0.3, 0.9, 0.7),
  ]);
}

/** Multicolor Spider: a huge spider rears up on its hind legs in a moonlit swamp, forelegs raised and fangs dripping venom, a web glistening behind it under light split between violet moonlight and green forest glow. */
export function nspiderm() {
  const R = rng(52012);
  const cx = 100, cy = 84;
  const ceph = smooth([[cx - 10, cy - 4], [cx - 6, cy - 12], [cx + 6, cy - 12], [cx + 10, cy - 4], [cx + 8, cy + 6], [cx, cy + 10], [cx - 8, cy + 6]]);
  const abd = smooth([[cx - 9, cy - 12], [cx - 18, cy - 22], [cx - 17, cy - 38], [cx, cy - 46], [cx + 17, cy - 38], [cx + 18, cy - 22], [cx + 9, cy - 12]]);
  const L = [[[cx - 6, cy - 6], [cx - 30, cy - 40], [cx - 16, cy - 56]], [[cx - 8, cy - 2], [cx - 48, cy - 30], [cx - 74, cy + 42]], [[cx - 8, cy + 2], [cx - 44, cy - 8], [cx - 56, cy + 46]], [[cx - 6, cy + 6], [cx - 30, cy + 12], [cx - 34, cy + 48]]];
  const legs = L.map(([a, k, f]) => sLeg(a, k, f, 4) + sLeg([2 * cx - a[0], a[1]], [2 * cx - k[0], k[1]], [2 * cx - f[0], f[1]], 4)).join('');
  const palps = taper([[cx - 4, cy + 6, 2.4], [cx - 9, cy + 12, 1.6], [cx - 6, cy + 17, 1]]) + taper([[cx + 4, cy + 6, 2.4], [cx + 9, cy + 12, 1.6], [cx + 6, cy + 17, 1]]);
  const eyes8 = [[-2, -5, 1.3], [2, -5, 1.3], [-5.5, -6, 0.9], [5.5, -6, 0.9], [-3.5, -9, 0.8], [3.5, -9, 0.8], [-1.2, -9.6, 0.6], [1.2, -9.6, 0.6]];
  return svg(defs([[0, '#0a0614'], [0.5, '#2e1a4a'], [0.85, '#5a4a7a'], [1, '#90a080']], '#e0d0ff', [lin('green2', [[0, '#061a0c'], [0.6, '#1e5a26'], [1, '#8ac050']]), rimFilter('rimG', '#d8ffb0', 0, -1)]), [
    rect('url(#sky)'), path('M120 -6H206V146H100Z', 'url(#green2)', 'opacity=".9"'),
    moon(40, 28, 13, '#f0e8ff', 3), pool('mv', 40, 28, 60, '#c8a8ff', 0.45), pool('gg', 170, 80, 70, '#a0f060', 0.35),
    web(100, 56, 70, '#e8e0ff', 0.45, 12),
    solid(taper([[14, 120, 6], [16, 70, 4], [10, 30, 2]]) + taper([[16, 76, 2.4], [30, 60, 1.2]]) + taper([[14, 52, 1.6], [2, 42, 0.8]]), '#1a0e26'),
    jungleTree(R, 184, 124, 110, '#0c2a10'), jungleTree(R, 160, 118, 70, '#1a4a1e'),
    stroke('M10 60q2 10 0 20M26 62q2 8 0 14M180 50q2 10 0 20M170 56q2 10 0 16', 0.8, '#5a8a4a', 'opacity=".6"'),
    path('M-6 112Q60 106 100 110T206 108V146H-6Z', '#140c22'), path('M100 110Q150 106 206 108V146H96Z', '#0c2010', 'opacity=".8"'),
    pool('wat', 100, 128, 70, '#9a70d0', 0.3), path(cloud(30, 112, 22) + cloud(170, 110, 24), '#8ac070', 'opacity=".25" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [solid(abd + ceph + palps + legs)]),
    stroke(`M${P(cx, cy - 42)}l-5 6l5 6l5 -6ZM${P(cx, cy - 28)}l-6 6M${P(cx, cy - 28)}l6 6`, 0.8, '#b8f070', 'opacity=".55"'),
    fangPair(cx, cy + 8, 1.5),
    path(`M${P(cx - 2.8, cy + 15.5)}q-1 2.4 0 3.4q1 -1 0 -3.4ZM${P(cx + 2.8, cy + 15.5)}q-1 2.4 0 3.4q1 -1 0 -3.4Z`, '#a0ff60'), circ(cx - 2.8, cy + 22, 0.8, '#a0ff60', 'opacity=".8"'),
    eyes8.map(([a, b2, r]) => circ(cx + a, cy + b2, r * 2.2, '#c890ff', 'opacity=".45" filter="url(#glow)"') + circ(cx + a, cy + b2, r, '#f0d8ff')).join(''),
    specks(R, 20, 0, 0, 100, 110, '#e0c8ff', 0.3, 1, 0.6), specks(R, 20, 100, 0, 200, 110, '#d8ffb0', 0.3, 1, 0.6),
  ]);
}
