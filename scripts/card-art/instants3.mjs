// Instants, part 3: two-color white-blue, blue-black, black-red and red-green, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, shadow, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const sky = (stops) => lin('sky', stops);
const base = (stops, rimC) => [sky(stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsWU = () => base([[0, '#0e1c44'], [0.55, '#3a6a9a'], [1, '#e8d8a8']], '#f0f8ff');
const defsUB = () => base([[0, '#04060e'], [0.55, '#1a2448'], [1, '#4a3a6a']], '#b8c8ff');
const defsBR = () => base([[0, '#060204'], [0.55, '#3a0a10'], [1, '#a8301a']], '#ffb090');
const defsRG = () => base([[0, '#1a0e08'], [0.5, '#6a3a14'], [1, '#c8b04a']], '#ffe0a0');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const chain = (x0, y0, x1, y1, n, col) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, a = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI; return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(Math.hypot(x1 - x0, y1 - y0) / n / 1.6)}" ry="1.4" fill="none" stroke="${col}" stroke-width=".9" transform="rotate(${r1(a + (i % 2 ? 0 : 0))} ${r1(x)} ${r1(y)})"/>`; }).join('');
const boat = (x, y, s, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>`;
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const beastQ = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -8], [-10, -16], [6, -16], [16, -10], [18, 2], [4, 8], [-14, 8]]) + 'M14 -12L24 -16L32 -12L34 -4L26 -2L18 -4Z' + 'M22 -16l-2 -8 6 6Z' + taper([[12, 4, 6], [18, 12, 4.4], [22, 18, 3.4]]) + taper([[4, 6, 6], [2, 14, 4.4], [0, 20, 3.4]]) + taper([[-14, 4, 7], [-22, 12, 5], [-26, 18, 3.6]]) + taper([[-8, 6, 7], [-8, 14, 5], [-6, 20, 3.6]]) + taper([[-20, -4, 2.6], [-30, -8, 1.4]]), SIL)}</g>`;

const kneelLegs = (b, dir = -1) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.2, gy = b.ground, kx = x + dir * u * 1.9; return taper([[x + dir * u * 0.3, hy, u * 0.7], [kx, hy + u * 0.3, u * 0.55], [kx + dir * u * 0.1, gy - u * 0.3, u * 0.45]]) + `M${r1(kx - u * 0.5)} ${r1(gy - u * 0.5)}h${r1(u)}l${r1(dir * u * 0.6)} ${r1(u * 0.5)}h${r1(-dir * u * 1.6)}Z` + taper([[x - dir * u * 0.3, hy, u * 0.7], [x - dir * u * 0.6, gy - u * 0.35, u * 0.55], [x - dir * u * 2.4, gy - u * 0.25, u * 0.4]]); };
const kneelClip = (id, b) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath>`;
const greatHelm = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.62)} ${r1(hy + u * 0.65)}V${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 1.05)} ${r1(hx + u * 0.62)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.65)}Z`; };

/* ------------------------------------------------------------------ white-blue */

/** WU instant 2: a lawmage raising an open palm, an enemy arrow volley frozen mid-air in a glowing pane of light. */
export function iwu2() {
  const R = rng(56002);
  const b = biped({ x: 50, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.4, 2.0, -0.9] });
  const [hx, hy] = b.hands.R;
  const arrows = Array.from({ length: 7 }, (_, i) => { const x = 104 + (i % 2) * 6, y = 40 + i * 11; return `<g transform="translate(${x} ${y}) rotate(180)"><path d="M0 0H-18" stroke="${SIL}" stroke-width="1.1"/><path d="M0 0l-4 -2.4v4.8Z" fill="${SIL}"/><path d="M-18 0l-3 -2.6M-18 0l-3 2.6" stroke="${SIL}" stroke-width=".9"/></g>`; }).join('');
  return svg(defsWU(), [
    rect('url(#sky)'), ridge(R, 112, 3, 4, '#6a8aaa', 'opacity=".6"'), ground(126, '#3a4a5a'),
    troop(R, 150, 200, 126, 12, '#1a2230'),
    `<path d="M92 30L102 26V126L92 122Z" fill="#e8f4ff" opacity=".35" filter="url(#glow)"/><path d="M92 30L102 26V126L92 122Z" fill="#e8f4ff" fill-opacity=".25" stroke="#ffffff" stroke-width="1"/>`,
    arrows, stroke('M94 40l6 4M94 70l6 -4M94 98l6 4', 0.6, '#ffffff', 'opacity=".8"'),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL)]),
    pool('h', hx, hy, 12, '#e8f4ff', 0.9), beam(hx, hy, 92, 76, 1, 12, '#e8f4ff', 0.25),
    sparkles(R, 12, 90, 26, 106, 126, '#ffffff', 2),
  ]);
}

/** WU instant 3: a charging warrior caught mid-stride in a ring of glowing runes, chains of light binding his arms. */
export function iwu3() {
  const R = rng(56003);
  const w = biped({ x: 120, ground: 126, h: 66, build: 1.2, stance: 1.6, armL: [-0.6, -0.4, -1.0, -1.6], armR: [0.8, 0.2, 1.6, -0.6] });
  const m = biped({ x: 40, ground: 126, h: 58, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.2, 2.0, -0.4] });
  const [ax, ay] = w.hands.R, [lx, ly] = w.hands.L;
  return svg(defsWU(), [
    rect('url(#sky)'), ground(126, '#3a4a5a'),
    `<ellipse cx="120" cy="126" rx="34" ry="6" fill="none" stroke="#e8f4ff" stroke-width="1.4" filter="url(#glow)"/>`, glyph(120, 80, 30, '#e8f4ff', 10),
    g('filter="url(#rim)"', [fig(w), path(helmOf(w), SIL), stroke(`M${r1(ax)} ${r1(ay + 4)}l6 -18`, 2), path(`M${r1(ax + 4)} ${r1(ay - 14)}c8 -2 10 6 6 10Z`, SIL), fig(m), path(hoodOf(m), SIL)]),
    chain(ax, ay, 150, 126, 7, '#ffffff'), chain(lx, ly, 92, 126, 7, '#ffffff'), chain(w.head[0], w.shoulderY + 8, 90, 50, 6, '#ffffff'),
    pool('m', m.hands.R[0], m.hands.R[1], 10, '#e8f4ff', 0.9),
    sparkles(R, 12, 90, 40, 160, 126, '#ffffff', 2),
  ]);
}

/** WU instant 4: two soldiers fading into shimmering light as a giant's club smashes down on the very spot where they stood. */
export function iwu4() {
  const R = rng(56004);
  const giant = biped({ x: 150, ground: 128, h: 100, build: 1.4, stance: 1.3, armL: [-0.6, 0.8, -1.0, 1.8], armR: [-1.2, 0.6, -2.4, 1.6] });
  const [cx, cy] = giant.hands.R;
  const club = taper([[cx + 4, cy - 6, 3], [cx - 14, cy + 14, 6], [82, 118, 10]]) + 'M76 112l-6 -4M84 108l2 -6M90 116l6 -2';
  const ghost = (x) => { const b = biped({ x, ground: 126, h: 44, build: 1.0, stance: 0.8 }); return `<g opacity=".4">${fig(b)}${path(helmOf(b), SIL)}</g>` + stroke(`M${x - 8} 126V80M${x} 126V74M${x + 8} 126V80`, 0.8, '#ffffff', 'opacity=".7"'); };
  return svg(defsWU(), [
    rect('url(#sky)'), ground(126, '#3a4a5a'),
    pool('a', 72, 96, 36, '#e8f4ff', 0.7), ghost(60), ghost(86),
    g('filter="url(#rim)"', [fig(giant), path(helmOf(giant) + horns(giant, 0.7), SIL), path(club, SIL)]),
    eye(giant.head[0] - 2, giant.head[1], 1, '#ffe08a'), eye(giant.head[0] + 2, giant.head[1], 1, '#ffe08a', -1),
    pool('hit', 82, 122, 18, '#ffffff', 0.7), path('M62 126l6 -6 6 3 6 -8 8 6 6 -4 6 9', 'none', 'stroke="#c8d8e8" stroke-width="1.2"'),
    ...[[64, 112], [98, 110], [70, 104], [92, 102]].map(([x, y], i) => path(`M${x} ${y}l4 -2 2 4 -4 2Z`, '#6a7a8a', `transform="rotate(${i * 30} ${x} ${y})"`)).join(''),
    sparkles(R, 24, 40, 60, 104, 126, '#ffffff', 2.4),
  ]);
}

/** WU instant 5: a great dome of light over a walled town, a storm of lightning bolts shattering against it. */
export function iwu5() {
  const R = rng(56005);
  const town = 'M40 126V104h10v-8h6v8h10V96l6 -8 6 8v30ZM80 126V100h12v-14l6 -6 6 6v14h12v26ZM120 126V106h8v-6h8v6h8V98l5 -6 5 6v28Z';
  return svg(defsWU(), [
    rect('url(#sky)'), path(cloud(40, 14, 50) + cloud(110, 8, 60) + cloud(180, 14, 50), '#1a2240'), ground(126, '#3a4a5a'),
    path(town, '#1a2230'), path('M86 104h4v4h-4ZM108 104h4v4h-4ZM54 108h3v3h-3Z', '#ffd890'),
    dome(100, 126, 78, 70, '#e8f4ff'),
    ...[[40, 20, 60, 70], [100, 14, 96, 56], [160, 20, 140, 72], [70, 16, 76, 60], [130, 16, 120, 60]].map(([x0, y0, x1, y1], i) => zap(bolt(x0, y0, x1, y1, 56050 + i, 5, 5), 1.2) + pool(`b${i}`, x1, y1, 8, '#ffffff', 0.9)).join(''),
    sparkles(R, 14, 30, 50, 170, 120, '#ffffff', 2),
  ]);
}

/** WU instant 6: a wall of glowing tidewater sweeping a charging army back off its feet. */
export function iwu6() {
  const R = rng(56006);
  return svg([...defsWU(), lin('tide', [[0, '#ffffff', 0.9], [1, '#6ab0e8', 0.7]], 1, 0)], [
    rect('url(#sky)'), ground(126, '#3a4a5a'),
    path('M-6 126C20 126 30 50 70 40C100 34 110 50 104 60C96 54 88 58 92 66C80 64 80 74 86 80C72 84 70 104 76 126Z', 'url(#tide)'), path('M70 40C100 34 110 50 104 60C96 54 88 58 92 66', 'none', 'stroke="#ffffff" stroke-width="1.6"'),
    troop(R, 110, 200, 126, 14, '#1a2230'),
    ...[[96, 96, -50], [110, 84, -30], [86, 110, -70]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 20, stance: 1.4, armL: [-1.2, -0.6, -2, -1.4], armR: [1.2, -0.6, 2, -1.4] }))}</g>`).join(''),
    sparkles(R, 24, 20, 40, 110, 126, '#ffffff', 2.4), specks(R, 30, 60, 30, 130, 120, '#ffffff', 0.4, 1.2),
  ]);
}

/** WU instant 7: a vast sphinx in the clouds, a lion's maned chest and heavy forepaws below a striped headdress, breathing frost that freezes the soldiers before it. */
export function iwu7() {
  const R = rng(56007);
  const nemes = 'M66 10Q100 -10 134 10L144 48L128 44L126 28Q100 18 74 28L72 44L56 48Z';
  const face = 'M78 24Q100 14 122 24L120 40Q116 52 100 56Q84 52 80 40Z';
  const chest = smooth([[52, 50], [76, 44], [100, 54], [124, 44], [148, 50], [156, 78], [144, 96], [56, 96], [44, 78]]);
  const legs = taper([[62, 76, 14], [56, 94, 12], [52, 104, 11]]) + taper([[138, 76, 14], [144, 94, 12], [148, 104, 11]]);
  const paws = 'M36 104q16 -8 30 0v8h-30ZM134 104q16 -8 30 0v8h-30Z';
  const ice = (x, s) => `<g transform="translate(${x} 128) scale(${s})"><path d="M-7 0L-6 -16L0 -26L6 -16L7 0Z" fill="#d8f4ff" fill-opacity=".75" stroke="#ffffff" stroke-width=".8"/></g>`;
  const men = [30, 60, 140, 170, 100].map((x) => biped({ x, ground: 128, h: 22, build: 1.1, stance: 0.8, armL: [-0.6, 0.4, -1.2, 0.2], armR: [0.6, 0.4, 1.2, 0.2] }));
  return svg([...defsWU(), lin('frost', [[0, '#ffffff', 0.95], [1, '#8ad8ff', 0.35]], 0, 1)], [
    rect('url(#sky)'), path(cloud(30, 106, 50) + cloud(170, 106, 50), '#2a3a5a', 'opacity=".9"'),
    g('filter="url(#rim)"', [solid(chest + legs + paws, '#1a2a44'), path(nemes, '#1a2a44'), path(face, '#24365a')]),
    stroke('M76 52q6 14 0 30M90 56q4 14 0 26M110 56q-4 14 0 26M124 52q-6 14 0 30', 1, '#4a6a9a', 'opacity=".8"'),
    stroke('M40 106v-4M46 105v-5M52 106v-4M148 106v-4M154 105v-5M160 106v-4', 1, '#c8e0ff'),
    stroke('M68 18L60 46M76 16L68 48M124 16L132 48M132 18L140 46', 1, '#c8e0ff', 'opacity=".55"'),
    stroke('M88 34q4 -3 8 0M104 34q4 -3 8 0M100 36v8l-3 2M94 50q6 3 12 0', 1, '#c8e0ff'),
    eye(92, 38, 1.5, '#e8f4ff'), eye(108, 38, 1.5, '#e8f4ff', -1),
    path('M94 52L106 52L180 128H20Z', 'url(#frost)', 'filter="url(#glow)"'), path('M97 52L103 52L128 128H72Z', '#ffffff', 'opacity=".6"'),
    ground(128, '#c8e8ff'),
    g('', men.map((m) => fig(m) + path(helmOf(m), SIL))), ...[30, 60, 100, 140, 170].map((x) => ice(x, 1)).join(''),
    sparkles(R, 30, 10, 60, 190, 126, '#ffffff', 2.2),
  ]);
}

/* ------------------------------------------------------------------ blue-black */

/** UB instant 1: a hooded sorcerer pinching a floating glowing rune between thumb and finger, snuffing it out in a wisp of smoke. */
export function iub1() {
  const R = rng(57001);
  const b = biped({ x: 60, ground: 126, h: 72, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.2, -0.2, 2.6, -0.6] });
  const [hx, hy] = b.hands.R, rx = hx + 12, ry = hy - 6;
  const pinch = taper([[hx, hy, 2.4], [hx + 6, hy - 5, 1.8], [rx - 1, ry - 2, 1.1]]) + taper([[hx, hy, 2.4], [hx + 7, hy + 1, 1.8], [rx - 1, ry + 2, 1.1]]);
  return svg(defsUB(), [
    rect('url(#sky)'), moon(160, 26, 10, '#c8d0ff', 2), ground(126, '#0e1020'),
    pool('r', rx, ry, 20, '#8ac8ff', 0.6), glyph(rx, ry, 6, '#c8e8ff', 6),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b, 1.6) + pinch, SIL)]),
    eye(b.head[0] + 2, b.head[1] + 1, 0.8, '#8ac8ff'),
    stroke(`M${r1(rx)} ${r1(ry - 6)}q-4 -10 4 -16q8 -6 2 -14q-6 -6 0 -14`, 1.4, '#8a8aa8', 'opacity=".6" filter="url(#soft)"'),
    path(sparkle(rx, ry, 3), '#ffffff'),
    specks(R, 20, 0, 0, 200, 140, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB instant 2: a huge pale drowned hand closed around a sailor's ankle, hauling him backward over the side of his boat. */
export function iub2() {
  const R = rng(57002);
  const s = biped({ x: 0, ground: 0, h: 50, build: 1.0, stance: 0.5, armL: [-1.0, -0.8, -1.4, -2.0], armR: [1.0, -0.8, 1.6, -2.0] });
  const sailor = `<g transform="translate(92 98) rotate(42)">${fig(s)}${path(`M${r1(s.head[0] - 4)} ${r1(s.head[1] - 3)}h8l-1 -3h-6Z`, SIL)}</g>`;
  const wrist = taper([[74, 134, 13], [78, 116, 11], [84, 104, 9]]);
  const fingers = [0, 1, 2, 3].map((k) => taper([[84 + k * 2, 104, 3.2], [92 + k * 1.4, 96 + k * 1.4, 2.4], [98 + k, 100 + k * 1.6, 1.6]])).join('') + taper([[80, 102, 3], [84, 94, 2.2], [92, 92, 1.4]]);
  return svg(defsUB(), [
    rect('url(#sky)'), moon(40, 26, 12, '#c8d0ff', 3), ground(110, '#060a18'),
    `<g filter="url(#rim)"><g transform="translate(146 106) rotate(16) scale(1.8)"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>${sailor}</g>`,
    path(wrist + fingers, '#b8ccd4', 'stroke="#4a6070" stroke-width=".8"'), stroke('M86 100l10 0', 0.6, '#4a6070'),
    `<ellipse cx="78" cy="111" rx="22" ry="3" fill="none" stroke="#8ac8ff" stroke-width=".9"/>`, path('M20 110q20 -6 40 0q20 6 40 0q20 -6 40 0q20 6 40 0', 'none', 'stroke="#4a6a8a" stroke-width="1"'),
    specks(R, 20, 0, 0, 200, 100, '#b8c8ff', 0.3, 0.9, 0.6), specks(R, 14, 60, 92, 110, 112, '#e8f4ff', 0.4, 1.2),
  ]);
}

/** UB instant 3: a sorcerer drawing a glowing thought-orb out of a helmed knight kneeling on one knee, along a bright purple thread. */
export function iub3() {
  const R = rng(57003);
  const m = biped({ x: 50, ground: 126, h: 66, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.4, 2.0, -0.8] });
  const k = biped({ x: 146, ground: 126, h: 70, build: 1.15, stance: 0.4, armL: [-0.3, 1.0, -0.5, 2.0], armR: [0.3, 1.0, 0.5, 2.0] });
  const [hx, hy] = m.hands.R, [kx, ky] = k.head;
  const thread = `M${r1(kx)} ${r1(ky - 8)}C${r1(kx - 10)} ${r1(ky - 36)} ${r1(hx + 24)} ${r1(hy - 24)} ${r1(hx + 4)} ${r1(hy)}`;
  return svg([...defsUB(), kneelClip('kn', k)], [
    rect('url(#sky)'), ground(126, '#0e1020'),
    g('filter="url(#rim)"', [fig(m), path(hoodOf(m), SIL), `<g clip-path="url(#kn)">${fig(k)}</g>`, path(greatHelm(k) + kneelLegs(k, -1) + `M${r1(kx)} ${r1(ky - k.unit * 0.95)}c4 -6 12 -6 14 0c-5 -2 -9 -1 -12 3Z`, SIL)]),
    stroke(`M${r1(kx - k.unit * 0.5)} ${r1(ky)}h${r1(k.unit)}`, 0.8, '#c8b0ff'),
    stroke(thread, 4, '#c88aff', 'filter="url(#glow)"'), stroke(thread, 1.6, '#f0e0ff'),
    pool('o', 110, 40, 14, '#c88aff', 0.95), circ(110, 40, 5, '#f0e0ff'), path(sparkle(110, 40, 4), '#ffffff'),
    pool('h', hx + 4, hy, 10, '#c88aff', 0.8),
    vortex(kx, ky, 12, '#c88aff', 4, 0.8),
    specks(R, 20, 0, 0, 200, 120, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB instant 4: a shadowy kraken arm rising out of black water to coil around and crush a small boat. */
export function iub4() {
  const R = rng(57004);
  const arm = taper([[70, 118, 12], [74, 80, 10], [92, 52, 8], [118, 46, 6], [134, 58, 4.4], [130, 74, 3], [118, 76, 2]]);
  const suckers = [[74, 96], [78, 80], [88, 62], [104, 50], [120, 48]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#4a3a6a"/>`).join('');
  return svg(defsUB(), [
    rect('url(#sky)'), moon(170, 24, 10, '#c8d0ff', 2), ground(112, '#060a18'),
    boat(122, 72, 1.2, -30),
    g('filter="url(#rim)"', [path(arm, SIL)]), suckers,
    path('M118 70l-6 -8M128 64l4 -8', 'none', 'stroke="#8a6a4a" stroke-width="1.6"'),
    path('M40 112q30 -8 60 0q30 8 60 0', 'none', 'stroke="#4a6a8a" stroke-width="1"'), `<ellipse cx="70" cy="113" rx="24" ry="3" fill="none" stroke="#8ac8ff" stroke-width=".8"/>`,
    specks(R, 30, 60, 60, 160, 112, '#e8f4ff', 0.3, 1),
  ]);
}

/** UB instant 5: a caster's shadow-double stepping out of a dark mirror, reaching to take his place. */
export function iub5() {
  const R = rng(57005);
  const a = biped({ x: 60, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.6, 0.6, 1.2, 1.2] });
  const d = biped({ x: 132, ground: 126, h: 64, build: 0.95, robe: 1, armL: [0.6, 0.6, 1.2, 1.2], armR: [0.3, 1.1, 0.5, 2.1] });
  return svg(defsUB(), [
    rect('url(#sky)'), ground(126, '#0e1020'),
    path('M120 126V40a24 30 0 0 1 48 0V126Z', '#1a1430', 'stroke="#8a7ab8" stroke-width="2.4"'), path('M126 126V42a18 24 0 0 1 36 0V126Z', '#06040e'),
    pool('mir', 144, 70, 30, '#6a4aa8', 0.6),
    g('filter="url(#rim)"', [fig(a), path(hoodOf(a), SIL)]),
    `<g filter="url(#rim)" opacity=".9">${fig(d)}${path(hoodOf(d), SIL)}</g>`,
    eye(d.head[0] - 2, d.head[1] + 1, 1, '#c88aff'), eye(d.head[0] + 2, d.head[1] + 1, 1, '#c88aff', -1),
    stroke('M120 60q-6 4 -4 10M120 90q-6 2 -2 8', 0.8, '#c88aff', 'opacity=".8"'),
    specks(R, 20, 0, 0, 200, 120, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB instant 6: a ghost ship with tattered sails gliding out of a fog bank, spectral lanterns burning. */
export function iub6() {
  const R = rng(57006);
  const hull = 'M30 100Q40 116 100 116Q150 116 168 98L176 86L160 94L36 94Z';
  const sails = 'M70 92V30M110 92V22M146 94V40M58 34h24l-2 28h-22l2 -14ZM96 26h28l-4 34l-6 -4l-4 6l-14 -2ZM136 44h20l-2 22h-18Z';
  return svg(defsUB(), [
    rect('url(#sky)'), moon(40, 24, 12, '#c8d0ff', 3), ground(116, '#060a18'),
    g('opacity=".85" filter="url(#rim)"', [path(hull, SIL), path(sails, '#1a1a2a', `stroke="${SIL}" stroke-width="1.6"`)]),
    path('M66 50l6 6M104 40l8 4M140 56l6 2', 'none', 'stroke="#8ac8ff" stroke-width=".6" opacity=".6"'),
    ...[[44, 92], [100, 96], [160, 90]].map(([x, y]) => pool(`l${x}`, x, y, 8, '#8affc8', 0.9)).join(''),
    path(cloud(30, 110, 30) + cloud(100, 116, 40) + cloud(170, 108, 30), '#4a5a7a', 'opacity=".55" filter="url(#smoke)"'),
    specks(R, 20, 0, 0, 200, 100, '#b8c8ff', 0.3, 0.9, 0.6),
  ]);
}

/** UB instant 7: a black whirlpool opening in the sea, dragging a fleet of ships down into the dark. */
export function iub7() {
  const R = rng(57007);
  let spiral = '';
  for (let i = 0; i < 6; i++) spiral += `<ellipse cx="100" cy="100" rx="${90 - i * 14}" ry="${30 - i * 4.6}" fill="none" stroke="${['#2a4a7a', '#3a5a8a', '#4a3a7a'][i % 3]}" stroke-width="${3 - i * 0.3}" transform="rotate(${i * 8} 100 100)"/>`;
  return svg(defsUB(), [
    rect('url(#sky)'), path(cloud(60, 20, 40) + cloud(150, 16, 50), '#0a0e1e'), ground(76, '#0a1428'),
    spiral, `<ellipse cx="100" cy="102" rx="20" ry="6" fill="#020206"/>`, pool('v', 100, 102, 24, '#6a2a9a', 0.6),
    boat(40, 92, 0.8, 30), boat(150, 84, 0.9, -24), boat(110, 118, 0.7, 60), boat(74, 74, 0.6, 10),
    specks(R, 30, 0, 70, 200, 140, '#e8f4ff', 0.3, 1),
  ]);
}

/** UB instant 8+: a colossal eye opening in the night sky, purple light pouring down on a city whose people collapse. */
export function iub8() {
  const R = rng(57008);
  const city = Array.from({ length: 12 }, (_, i) => { const x = i * 18 - 4, h = 18 + ((i * 7) % 5) * 8; return `M${x} 126V${126 - h}h${i % 3 ? 14 : 8}l${i % 3 ? 0 : 3} -6l3 6V126Z`; }).join('');
  return svg(defsUB(), [
    rect('url(#sky)'), path('M30 40Q100 -10 170 40Q100 80 30 40Z', '#e8d8ff', 'filter="url(#glow)" opacity=".7"'), path('M34 40Q100 0 166 40Q100 76 34 40Z', '#1a0a2e', 'stroke="#e8d8ff" stroke-width="1.4"'),
    circ(100, 40, 14, '#8a2ac8'), circ(100, 40, 6, '#020206'), circ(96, 36, 2, '#ffffff'),
    beam(100, 50, 100, 126, 10, 80, '#c88aff', 0.25), ground(126, '#0e0a1a'),
    path(city, '#0a0814'), path(Array.from({ length: 14 }, (_, i) => `M${8 + i * 14} 118h2v2h-2Z`).join(''), '#c88aff'),
    ...[[50, 124, 80], [140, 124, -80], [96, 124, 90]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 12 }))}</g>`).join(''),
    specks(R, 20, 0, 0, 200, 120, '#c8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/* ------------------------------------------------------------------ black-red */

/** BR instant 1: an assassin flicking a dagger dripping glowing poison, a green-red trail behind it. */
export function ibr1() {
  const R = rng(58001);
  const b = biped({ x: 60, ground: 126, h: 62, build: 0.9, stance: 1.5, armL: [-0.6, 0.8, -1.2, 1.4], armR: [1.2, -0.6, 2.4, -1.0] });
  return svg(defsBR(), [
    rect('url(#sky)'), ground(126, '#140606'),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b, 1.5), SIL)]),
    `<g transform="translate(140 68) rotate(-12)"><path d="${blade(0, 0, 0, 18, 3.4)}" fill="#c8c8d0" stroke="${SIL}" stroke-width=".6"/><path d="M-6 -1.4h6v2.8h-6Z" fill="${SIL}"/></g>`,
    beam(b.hands.R[0] + 4, b.hands.R[1], 138, 70, 0.5, 4, '#ff6a3a', 0.4),
    ...[[150, 76], [146, 84], [152, 92]].map(([x, y]) => path(`M${x} ${y}q-2 3 0 5q2 -2 0 -5Z`, '#a8ff6a')).join(''), pool('p', 152, 68, 10, '#a8ff6a', 0.7),
    specks(R, 20, 0, 0, 200, 120, '#ffb090', 0.3, 0.9, 0.6),
  ]);
}

/** BR instant 2: a burning demon claw bursting out of a lava crack to seize a fleeing soldier's ankle. */
export function ibr2() {
  const R = rng(58002);
  const s = biped({ x: 132, ground: 120, h: 52, build: 1.0, stance: 1.8, armL: [-0.6, -0.8, -1.0, -2.0], armR: [1.0, -0.2, 2.0, -0.6] });
  const claw = taper([[78, 136, 18], [84, 112, 14], [98, 100, 10]]) + [-1, 0, 1, 2].map((k) => taper([[98, 100, 4.4], [108 + k * 3, 94 + k * 5, 3], [116 + k * 3, 100 + k * 5, 1.4]])).join('');
  return svg(defsBR(), [
    rect('url(#sky)'), ground(120, '#1a0806'),
    path('M50 120L66 124L80 132L96 126L110 130L130 120Z', '#ff8a2a', 'filter="url(#glow)"'), path('M56 120L70 123L82 128L96 124L112 126L124 120Z', '#fff0a0'),
    g('filter="url(#rim)"', [`<g transform="rotate(16 120 120)">${fig(s)}${path(helmOf(s), SIL)}</g>`, path(claw, SIL)]),
    path(flames(R, 7, 70, 104, 124, 8, 18, 3, 6), 'url(#fire)'),
    specks(R, 30, 40, 60, 140, 120, '#ffb050', 0.3, 1),
  ]);
}

/** BR instant 3: a cultist hurling a flaming skull at a line of soldiers crouched behind overlapping round shields. */
export function ibr3() {
  const R = rng(58003);
  const c = biped({ x: 40, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.6, -1.0, 1.4, -2.2] });
  const men = [146, 162, 178, 194].map((x) => biped({ x, ground: 126, h: 44, build: 1.1, stance: 1.0 }));
  const shields = [142, 158, 174, 190].map((x) => `<circle cx="${x}" cy="104" r="9" fill="#3a1a14" stroke="${SIL}" stroke-width="1.2"/><circle cx="${x}" cy="104" r="2" fill="#c8a060"/>`).join('');
  return svg(defsBR(), [
    rect('url(#sky)'), ground(126, '#140606'),
    g('filter="url(#rim)"', [fig(c), path(hoodOf(c, 1.6), SIL), ...men.map((m) => fig(m) + path(helmOf(m), SIL)), shields]),
    stroke('M150 100v-30M182 100v-34', 1.2), path('M148 70l2 -6 2 6ZM180 66l2 -6 2 6Z', SIL),
    beam(c.hands.R[0], c.hands.R[1], 104, 66, 1, 12, 'url(#fire)', 0.6),
    `<circle cx="108" cy="66" r="16" fill="#ff8a2a" opacity=".4" filter="url(#glow)"/>`, path(flames(R, 5, 100, 118, 68, 10, 18, 4, 7), 'url(#fire)', 'transform="rotate(-60 108 66)"'),
    path(skullD(108, 66, 1.3), '#e8d8c8'), sockets(108, 66, 1.3, '#ff4a1a'),
    specks(R, 30, 0, 20, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** BR instant 4: a horned warlock loosing a bolt of blood-red lightning that blasts a knight backward. */
export function ibr4() {
  const R = rng(58004);
  const w = biped({ x: 46, ground: 126, h: 66, build: 1.0, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.4, 2.0, -0.8] });
  const k = biped({ x: 150, ground: 126, h: 60, build: 1.1, stance: 1.6, armL: [-1.0, -0.8, -1.6, -1.8], armR: [1.0, -0.8, 1.6, -1.8] });
  const [hx, hy] = w.hands.R;
  return svg(defsBR(), [
    rect('url(#sky)'), ground(126, '#140606'),
    g('filter="url(#rim)"', [fig(w), path(hoodOf(w) + horns(w, 1.1), SIL), `<g transform="rotate(18 150 126)">${fig(k)}${path(helmOf(k), SIL)}</g>`]),
    zap(bolt(hx + 2, hy, 136, 84, 58041, 8, 7), 1.6, '#ff2a2a', '#ffe0d0'), zap(bolt(110, 80, 130, 110, 58042, 4, 4), 0.8, '#ff2a2a', '#ffe0d0'),
    pool('hit', 138, 86, 20, '#ff6a4a', 0.9), rays(138, 86, 6, 18, 12, '#ffd0c0', 1, 0.8),
    specks(R, 30, 0, 20, 200, 126, '#ffb090', 0.3, 1),
  ]);
}

/** BR instant 5: fire raining onto a graveyard as dark, ember-boned skeletons haul themselves out of their graves, claws dug into the earth. */
export function ibr5() {
  const R = rng(58005);
  const ember = '#ffb070';
  const skel = (x, y, s, flip) => { const body = taper([[0, -26, 2.6], [1, -6, 2.2]]) + 'M-10 -26h20v3h-20Z' + taper([[-9, -24, 2.4], [-18, -16, 1.8], [-24, -4, 1.4]]) + taper([[9, -24, 2.4], [18, -34, 1.8], [28, -30, 1.4]]) + skullD(0, -34, 1.4); return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${path(body, SIL)}${stroke('M-7 -20q7 4 14 0M-7 -16q7 4 14 0M-6 -12q6 4 12 0M-24 -4l-4 2M-24 -4l-1 4M-24 -4l3 3M28 -30l4 -3M28 -30l5 0M28 -30l3 3M-9 -24l-9 8l-6 12M9 -24l9 -10l10 4', 1, ember)}${sockets(0, -34, 1.4, '#ff4a1a')}${path(flames(R, 3, -8, 8, -38, 5, 10, 2, 4), 'url(#fire)')}</g>`; };
  const mound = (x) => path(`M${x - 28} 128Q${x} 108 ${x + 28} 128Z`, '#2a1210', `stroke="${SIL}" stroke-width=".8"`);
  return svg(defsBR(), [
    rect('url(#sky)'), ground(124, '#1a0806'),
    path('M4 124V102a8 8 0 0 1 16 0V124ZM80 124V104a7 7 0 0 1 14 0V124ZM160 124V100a8 8 0 0 1 16 0V124ZM186 124V96h3v-6h4v6h3v28ZM98 124V98h3v-6h4v6h3v26Z', '#2a1010', `stroke="${SIL}" stroke-width=".6"`),
    `<g filter="url(#rim)">${skel(48, 126, 1.3, 1)}${skel(144, 126, 1.15, -1)}</g>`, mound(48), mound(144),
    path('M26 120l-4 -4M30 122l-2 -5M166 120l4 -4M162 122l2 -5', 'none', `stroke="${SIL}" stroke-width="1.4"`),
    ...[48, 144].map((x) => path(flames(R, 5, x - 16, x + 16, 120, 6, 12, 3, 5), 'url(#fire)', 'opacity=".8"')).join(''),
    ...[[40, 20, 6], [100, 10, 5], [170, 30, 6], [76, 40, 4]].map(([x, y, r]) => beam(x - 20, y - 30, x, y, 0.5, r, 'url(#fire)', 0.7) + fireball(x, y, r)).join(''),
    specks(R, 30, 0, 20, 200, 118, '#ffb050', 0.3, 1),
  ]);
}

/** BR instant 6: a towering demon face in smoke exhaling a torrent of black fire over a fleeing company. */
export function ibr6() {
  const R = rng(58006);
  const face = 'M20 30Q40 4 70 16Q84 34 80 56Q74 74 56 80L40 76Q22 64 20 30Z';
  return svg([...defsBR(), lin('bfire', [[0, '#1a0a0a'], [0.6, '#6a1010'], [1, '#ff6a2a']], 1, 0)], [
    rect('url(#sky)'), ground(126, '#140606'),
    path(cloud(40, 40, 50) + cloud(40, 70, 40), '#2a1010', 'filter="url(#smoke)" opacity=".8"'),
    path(face, SIL, 'filter="url(#rim)"'), path('M34 18C26 4 14 2 8 8C16 8 22 14 26 24ZM62 14C66 0 78 -4 84 0C76 2 70 8 68 18Z', SIL),
    eye(42, 40, 2, '#ff4a1a'), eye(64, 40, 2, '#ff4a1a', -1), path('M48 62Q60 58 72 64L64 70Z', '#ff6a2a'),
    path('M70 62C110 50 150 70 206 80V136C150 120 100 100 70 72Z', 'url(#bfire)', 'opacity=".85"'), path(flames(R, 12, 100, 200, 120, 10, 26, 5, 9), 'url(#fire)', 'opacity=".8"'),
    troop(R, 120, 200, 126, 12, '#0a0404'),
    specks(R, 40, 60, 40, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** BR instant 8+: a volcano raining skull-shaped lava bombs in high arcs down onto a walled city with towers and a gate. */
export function ibr8() {
  const R = rng(58008);
  const city = 'M70 128V96h12V82l6 -8 6 8v14h16V100h12V84l6 -8 6 8v16h16V96h12V80l6 -8 6 8v16h12V128ZM118 128v-14a8 8 0 0 1 16 0v14Z';
  const crenel = Array.from({ length: 14 }, (_, i) => `M${72 + i * 9} 96v-4h4v4`).join('');
  return svg(defsBR(), [
    rect('url(#sky)'), path('M-10 120L30 40H50L90 120Z', '#1a0806'), path('M30 40Q40 30 50 40L46 56Q40 50 34 56Z', '#ff8a2a', 'filter="url(#glow)"'),
    path(cloud(40, 20, 34) + cloud(20, 10, 24), '#2a1010', 'filter="url(#smoke)"'),
    ...[[90, 84, 0.9], [140, 70, 1.0], [180, 80, 0.85]].map(([x, y, s]) => stroke(`M40 36Q${r1((40 + x) / 2)} -30 ${x} ${y}`, 4 * s, 'url(#fire)', 'opacity=".55"') + `<circle cx="${x}" cy="${y}" r="${10 * s}" fill="#ff6a2a" opacity=".5" filter="url(#glow)"/>` + path(skullD(x, y, s * 1.2), '#ffb04a') + sockets(x, y, s * 1.2, '#3a0a0a')).join(''),
    ground(128, '#140606'), path(city + crenel, '#2a1010', `stroke="${SIL}" stroke-width=".8"`), path('M120 128v-12a6 6 0 0 1 12 0v12Z', '#0a0404'),
    path(flames(R, 5, 80, 110, 96, 6, 14, 3, 6) + flames(R, 5, 150, 190, 96, 6, 14, 3, 6), 'url(#fire)'),
    specks(R, 40, 0, 0, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ red-green */

/** RG instant 1: a wolf leaping through a hoop of fire, mane streaming sparks. */
export function irg1() {
  const R = rng(59001);
  const wolf = `<g transform="translate(100 74) rotate(-10) scale(1.3)">${solid(smooth([[-30, 0], [-24, -8], [-6, -10], [8, -8], [14, -2], [8, 6], [-10, 6], [-26, 4]]) + taper([[8, -6, 9], [18, -12, 6]]) + 'M14 -16L22 -18L30 -14L36 -12L30 -8L36 -6L26 -4L16 -8ZM16 -16l2 -7 4 6Z' + taper([[8, 0, 5], [18, 6, 3.4], [28, 4, 2.4]]) + taper([[4, 2, 5], [14, 10, 3.4], [24, 10, 2.4]]) + taper([[-24, 0, 7], [-30, 8, 4], [-40, 10, 2.6]]) + taper([[-20, 2, 6], [-28, 10, 3.6], [-38, 14, 2.4]]) + smooth([[-28, -4], [-40, -10], [-54, -6], [-44, -1], [-30, 2]]), SIL)}</g>`;
  return svg(defsRG(), [
    rect('url(#sky)'), g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 6, 126, between(R, 30, 50), '#2a2a10'))), ground(126, '#3a2a10'),
    `<ellipse cx="102" cy="72" rx="20" ry="34" fill="none" stroke="#ff8a2a" stroke-width="5" filter="url(#glow)"/>`, `<ellipse cx="102" cy="72" rx="20" ry="34" fill="none" stroke="#ffd08a" stroke-width="1.6"/>`,
    path(flames(R, 8, 84, 120, 40, 6, 12, 3, 5), 'url(#fire)'),
    `<g filter="url(#rim)">${wolf}</g>`, eye(132, 58, 0.9, '#ffe04a'),
    sparkles(R, 14, 60, 30, 160, 110, '#ffe08a', 2),
  ]);
}

/** RG instant 2: a barbarian swelling with power, veins of fire and leaf-green light pulsing along his raised arms. */
export function irg2() {
  const R = rng(59002);
  const b = biped({ x: 100, ground: 128, h: 84, build: 1.5, stance: 1.3, armL: [-0.6, -1.0, -0.4, -2.4], armR: [0.6, -1.0, 0.4, -2.4] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defsRG(), [
    rect('url(#sky)'), ground(128, '#3a2a10'), pool('aura', 100, 80, 60, '#c8ff6a', 0.45),
    g('filter="url(#rim)"', [fig(b), path(horns(b, 0.9), SIL)]),
    stroke(`M${r1(lx)} ${r1(ly)}L${r1(b.elbows.L[0])} ${r1(b.elbows.L[1])}L${r1(b.head[0] - 6)} ${r1(b.shoulderY + 4)}M${r1(rx)} ${r1(ry)}L${r1(b.elbows.R[0])} ${r1(b.elbows.R[1])}L${r1(b.head[0] + 6)} ${r1(b.shoulderY + 4)}`, 1, '#ffb04a', 'filter="url(#glow)"'),
    stroke(`M${r1(b.head[0] - 8)} ${r1(b.shoulderY + 10)}q8 10 16 0M${r1(b.head[0])} ${r1(b.shoulderY + 14)}v14`, 0.9, '#c8ff6a'),
    pool('fl', lx, ly - 4, 12, '#ffb04a', 0.9), pool('fr', rx, ry - 4, 12, '#c8ff6a', 0.9),
    rays(100, 70, 40, 70, 16, '#ffe08a', 0.8, 0.4), sparkles(R, 14, 40, 20, 160, 120, '#ffe08a', 2),
  ]);
}

/** RG instant 3: a giant hurling a burning tree trunk at an enemy watchtower. */
export function irg3() {
  const R = rng(59003);
  const gi = biped({ x: 50, ground: 130, h: 104, build: 1.4, stance: 1.3, armL: [-0.6, 0.8, -1.0, 1.8], armR: [0.4, -1.4, 1.4, -2.4] });
  const [hx, hy] = gi.hands.R;
  return svg(defsRG(), [
    rect('url(#sky)'), ground(128, '#3a2a10'),
    path('M162 128V70h-4v-8h6v4h4v-4h6v4h4v-4h6v8h-4V128Z', '#2a1a0a', `stroke="${SIL}" stroke-width="1"`),
    g('filter="url(#rim)"', [fig(gi)]),
    `<g transform="rotate(16 124 46)">${path('M96 43h56v7h-56Z', '#3a2414', `stroke="${SIL}" stroke-width="1"`)}${path('M112 43l-2 -8M134 50l2 7M150 43l6 -4M150 50l6 3', 'none', 'stroke="#3a2414" stroke-width="2"')}</g>`,
    path(flames(R, 8, 100, 150, 46, 6, 16, 3, 6), 'url(#fire)', 'transform="rotate(16 124 46)"'),
    beam(hx + 4, hy, 98, 40, 0.5, 4, '#ffd08a', 0.3), stroke('M84 30q8 -6 14 -2M80 40q10 -4 16 0', 0.8, '#ffe08a', 'opacity=".7"'),
    sparkles(R, 12, 60, 10, 170, 80, '#ffe08a', 2),
  ]);
}

/** RG instant 4: the earth splitting into a lava-filled chasm, trees and soldiers toppling into it. */
export function irg4() {
  const R = rng(59004);
  return svg(defsRG(), [
    rect('url(#sky)'), ground(112, '#3a2a10'),
    path('M70 112L84 146H120L132 112Z', '#ff6a1a', 'filter="url(#glow)"'), path('M74 112L88 146H116L128 112L118 120L102 114L88 122Z', '#ffd08a'),
    path('M40 112L72 106L80 124L48 122ZM160 112L130 106L122 124L154 122Z', '#4a3a1a', `stroke="${SIL}" stroke-width=".8"`),
    `<g transform="rotate(-24 74 110)">${pine(74, 110, 44, '#1e2a0e')}</g>`, `<g transform="rotate(30 128 110)">${pine(128, 110, 50, '#1e2a0e')}</g>`,
    ...[[92, 104, -60], [112, 110, 70]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 18, stance: 1.4, armL: [-1.2, -0.6, -2, -1.4], armR: [1.2, -0.6, 2, -1.4] }))}</g>`).join(''),
    troop(R, 0, 40, 112, 10, '#1e1408'), troop(R, 164, 200, 112, 10, '#1e1408'),
    specks(R, 30, 60, 60, 140, 112, '#ffb050', 0.3, 1),
  ]);
}

/** RG instant 5: a colossal fist of molten rock and roots smashing down onto a fortress wall. */
export function irg5() {
  const R = rng(59005);
  const arm = taper([[200, -10, 30], [160, 30, 26], [124, 60, 22]]);
  const fist = smooth([[106, 48], [130, 42], [146, 54], [142, 74], [120, 82], [102, 72]]) + [0, 1, 2, 3].map((i) => `M${104 + i * 10} ${80 - i * 2}a5.4 5.4 0 1 0 .01 0Z`).join('') + taper([[140, 50, 7], [146, 64, 6], [138, 72, 4]]);
  return svg(defsRG(), [
    rect('url(#sky)'), ground(128, '#3a2a10'),
    path('M40 128V92h8v-6h8v6h8v-6h8v6h8v-6h8v6h8v-6h8v6h8V128Z', '#2a1a0a', `stroke="${SIL}" stroke-width="1"`),
    path('M96 92L104 100L112 92', 'none', 'stroke="#ffd08a" stroke-width="2" filter="url(#glow)"'),
    g('filter="url(#rim)"', [path(arm + fist, '#2a1a0a')]),
    stroke('M190 0l-20 30l-20 20M176 20l-24 24M140 56l-14 10M120 60l8 14', 1.6, '#ff6a1a', 'filter="url(#glow)"'),
    stroke('M184 10q-10 20 -30 30M150 44q-8 10 -20 12', 1.2, '#6ac83a'),
    ...[[90, 86], [110, 80], [80, 76], [128, 88]].map(([x, y], i) => path(`M${x} ${y}h6v5h-6Z`, '#4a3a2a', `transform="rotate(${i * 25} ${x} ${y})" stroke="${SIL}" stroke-width=".5"`)).join(''),
    pool('hit', 110, 90, 30, '#ffb04a', 0.6),
    specks(R, 30, 40, 40, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** RG instant 6: a volcano cracking open as a huge horned wurm bursts from its flank, green lightning crackling. */
export function irg6() {
  const R = rng(59006);
  const wurm = taper([[60, 140, 22], [70, 100, 20], [96, 70, 16], [124, 56, 12]]) + 'M118 48L140 40L160 48L154 58L138 62L122 64Z' + 'M128 46C126 30 118 24 110 26C118 30 122 36 122 48ZM142 42C148 28 158 24 164 26C156 30 152 36 148 44Z';
  return svg(defsRG(), [
    rect('url(#sky)'), path('M10 128L80 30H120L190 128Z', '#2a1a0a'), path('M82 30Q100 20 118 30L112 44Q100 36 88 44Z', '#ff8a2a', 'filter="url(#glow)"'),
    path(cloud(100, 14, 40), '#2a1a0a', 'filter="url(#smoke)"'),
    path('M50 110L66 86L74 100L90 76', 'none', 'stroke="#ff6a1a" stroke-width="2.4" filter="url(#glow)"'),
    g('filter="url(#rim)"', [path(wurm, SIL)]), eye(144, 50, 1.4, '#c8ff6a'),
    path('M150 56l2 4 2 -4M156 54l2 4 2 -4', 'none', 'stroke="#f0e8d0" stroke-width=".8"'),
    zap(bolt(170, 10, 160, 40, 59061, 5, 5), 1.2, '#8aff4a', '#f0ffe0'), zap(bolt(30, 20, 60, 60, 59062, 5, 5), 1.2, '#8aff4a', '#f0ffe0'),
    ground(128, '#3a2a10'), troop(R, 140, 200, 128, 10, '#1e1408'),
    specks(R, 40, 0, 0, 200, 126, '#ffb050', 0.3, 1),
  ]);
}
