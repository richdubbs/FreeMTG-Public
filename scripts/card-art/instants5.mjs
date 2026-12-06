// Instants, part 5: two-color white-green, blue-green and white-red, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing, featherWing } from './pairs1.mjs';
import { blade, horns, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsWG = () => base([[0, '#14301a'], [0.55, '#6a9a4a'], [1, '#f0e8b0']], '#fffbe0');
const defsUG = () => base([[0, '#06202a'], [0.55, '#2a6a6a'], [1, '#a8d8b0']], '#d8fff0');
const defsWR = () => base([[0, '#2a0e0a'], [0.55, '#a84a1a'], [1, '#f8e0a0']], '#fff4d0');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const boat = (x, y, s, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>`;
const stag = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-20, 0], [-18, -12], [-4, -14], [10, -12], [16, -4], [10, 4], [-12, 4]]) + taper([[10, -10, 7], [18, -22, 5], [22, -28, 4]]) + 'M20 -32L30 -30L34 -26L26 -24L20 -26Z' + taper([[10, 2, 3.4], [18, 10, 2.4], [26, 8, 1.8]]) + taper([[6, 2, 3.4], [12, 12, 2.4], [20, 14, 1.8]]) + taper([[-16, 0, 4], [-24, 8, 2.6], [-32, 10, 1.8]]) + taper([[-12, 2, 4], [-18, 12, 2.6], [-26, 16, 1.8]]) + 'M-20 -8l-4 -4 2 6Z', SIL)}${stroke('M22 -32C18 -44 10 -48 4 -50M18 -42l-8 -2M14 -46l-2 -8M24 -32C28 -44 36 -50 42 -50M30 -44l6 -6M34 -48l2 -6', 1.4, SIL)}</g>`;
const quad = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [18, -10], [20, 2], [4, 8], [-14, 8]]) + 'M16 -14L28 -16L34 -10L30 -4L20 -4Z' + 'M20 -16a3.6 3.6 0 1 0 .01 0Z' + taper([[12, 4, 7], [14, 14, 5], [14, 20, 4]]) + taper([[2, 6, 7], [2, 14, 5], [0, 20, 4]]) + taper([[-14, 4, 8], [-16, 14, 5.4], [-16, 20, 4]]) + taper([[-6, 6, 8], [-6, 14, 5.4], [-8, 20, 4]]), SIL)}</g>`;
const bird = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(spreadWing(0, 0, 30, 16, -1) + spreadWing(4, 0, 30, 16, 1) + smooth([[-6, 4], [0, -2], [10, -2], [16, 2], [10, 6], [-2, 8]]) + 'M14 -2L22 0L14 4Z' + taper([[-6, 4, 4], [-18, 10, 6], [-22, 14, 2]]), SIL)}</g>`;

const leaper = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-20, -2], [-16, -12], [0, -14], [12, -12], [17, -6], [12, 2], [-12, 2]]) + taper([[11, -10, 7], [18, -21, 5], [21, -27, 4]]) + 'M19 -31L29 -29L33 -25L25 -23L19 -25Z' + 'M18 -29l-3 -5 4 2Z' + taper([[10, 0, 3.6], [18, 4, 2.6], [14, 11, 2]]) + taper([[6, 0, 3.6], [14, 6, 2.6], [10, 12, 2]]) + taper([[-14, -2, 4.4], [-24, 4, 3], [-36, 2, 2]]) + taper([[-10, 0, 4.4], [-20, 8, 3], [-32, 10, 2]]) + 'M-20 -8l-5 -3 2 6Z', SIL)}${stroke('M21 -31C17 -43 9 -47 3 -49M17 -41l-8 -2M13 -45l-2 -8M23 -31C27 -43 35 -49 41 -49M29 -43l6 -6M33 -47l2 -6', 1.4, SIL)}</g>`;

const bearQ = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-22, 4], [-22, -10], [-8, -18], [8, -18], [16, -12], [18, 2], [4, 8], [-14, 8]]) + smooth([[12, -14], [20, -20], [28, -18], [34, -12], [38, -9], [34, -5], [24, -4], [14, -6]]) + 'M19 -20a3.4 3.4 0 1 0 .01 0ZM25 -21a3 3 0 1 0 .01 0Z' + taper([[12, 4, 7], [20, 10, 5], [26, 12, 4]]) + taper([[2, 6, 7], [-2, 12, 5], [-6, 16, 4]]) + taper([[-14, 4, 8], [-22, 10, 5.4], [-30, 12, 4]]) + taper([[-6, 6, 8], [-4, 12, 5.4], [0, 16, 4]]), SIL)}</g>`;

const wolfR = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-30, 0], [-24, -8], [-6, -10], [8, -8], [14, -2], [8, 6], [-10, 6], [-26, 4]]) + taper([[8, -6, 9], [18, -12, 6]]) + 'M14 -16L22 -18L30 -14L36 -12L30 -8L36 -6L26 -4L16 -8ZM16 -16l2 -7 4 6Z' + taper([[8, 0, 5], [18, 6, 3.4], [28, 4, 2.4]]) + taper([[4, 2, 5], [14, 10, 3.4], [24, 10, 2.4]]) + taper([[-24, 0, 7], [-30, 8, 4], [-40, 10, 2.6]]) + taper([[-20, 2, 6], [-28, 10, 3.6], [-38, 14, 2.4]]) + smooth([[-28, -4], [-40, -10], [-54, -6], [-44, -1], [-30, 2]]), SIL)}</g>`;

/* ------------------------------------------------------------------ white-green */

/** WG instant 1: a dryad kneeling to cup a glowing sapling as a raider's axe stops dead against the shimmering dome of light over it. */
export function iwg1() {
  const R = rng(63001);
  const d = biped({ x: 62, ground: 140, h: 66, build: 0.9, robe: 1, armL: [-0.2, 1.0, -0.6, 1.8], armR: [0.9, 0.6, 1.9, 0.9] });
  const r = biped({ x: 168, ground: 128, h: 62, build: 1.2, stance: 1.4, armL: [-0.9, -0.8, -1.8, -1.0], armR: [0.6, 0.6, 1.0, 1.4] });
  const [ax, ay] = r.hands.L;
  const sap = taper([[110, 128, 3.4], [110, 108, 2.4], [112, 96, 1.2]]) + 'M110 116q-10 -4 -12 -12q10 0 12 8ZM111 108q10 -4 12 -12q-10 0 -12 8ZM111 100q-6 -6 -6 -12q6 2 6 10Z';
  return svg([...defsWG(), `<clipPath id="kn"><rect x="-10" y="-10" width="220" height="128"/></clipPath>`], [
    rect('url(#sky)'), g('', Array.from({ length: 7 }, (_, i) => oak(R, i * 32, 128, between(R, 40, 60), '#2a4a2a'))), ground(128, '#4a5a2a'),
    dome(110, 128, 26, 36, '#fffbe0'), pool('s', 110, 108, 24, '#e8ffb0', 0.8), path(sap, '#8ae85a', 'stroke="#2a4a1a" stroke-width=".6"'),
    g('filter="url(#rim)"', [`<g clip-path="url(#kn)">${fig(d)}${path(hoodOf(d), SIL)}</g>`, path('M40 128Q48 118 62 118Q76 118 86 128Z', SIL), fig(r), path(helmOf(r) + horns(r, 0.6), SIL)]),
    stroke(`M${r1(ax)} ${r1(ay)}L132 98`, 2.4, '#3a2414'), path('M130 92q-6 8 0 14l6 -6Z', '#a8a8b0', `stroke="${SIL}" stroke-width=".6"`),
    pool('hit', 130, 99, 12, '#ffffff', 0.95), path(sparkle(130, 99, 6), '#ffffff'),
    sparkles(R, 14, 88, 84, 134, 128, '#ffffff', 2),
  ]);
}

/** WG instant 2: a knight raising a sword sheathed in climbing vines and leaf-green light, growing stronger. */
export function iwg2() {
  const R = rng(63002);
  const k = biped({ x: 92, ground: 128, h: 76, build: 1.25, stance: 1.3, armL: [-0.6, 0.8, -1.0, 1.8], armR: [0.5, -1.0, 0.8, -2.4] });
  const [hx, hy] = k.hands.R;
  return svg(defsWG(), [
    rect('url(#sky)'), ground(128, '#4a5a2a'), pool('a', 100, 80, 56, '#c8ff8a', 0.45),
    g('filter="url(#rim)"', [fig(k), path(helmOf(k), SIL), path(blade(hx, hy, -80, 46, 4), SIL)]),
    stroke(`M${r1(hx)} ${r1(hy)}q8 -10 0 -18q-8 -10 2 -20q6 -8 4 -12`, 1.4, '#6ac83a'),
    ...[[hx + 4, hy - 10], [hx - 4, hy - 22], [hx + 6, hy - 34]].map(([x, y], i) => path(`M${r1(x)} ${r1(y)}q${i % 2 ? -6 : 6} -2 ${i % 2 ? -8 : 8} -8q${i % 2 ? 6 : -6} 0 ${i % 2 ? 8 : -8} 8Z`, '#8ae85a')).join(''),
    rays(hx + 4, hy - 30, 6, 30, 12, '#fffbe0', 1, 0.6), sparkles(R, 14, 50, 20, 150, 120, '#fffbe0', 2),
  ]);
}

/** WG instant 3: a stag in a clean bounding leap through a hunter's arrows, its glowing antlers bending them aside. */
export function iwg3() {
  const R = rng(63003);
  const h = biped({ x: 30, ground: 128, h: 48, build: 1.0, stance: 1.2, armL: [1.1, 0.0, 2.2, -0.1], armR: [-0.2, 0.1, 0.2, 0.0] });
  const arrow = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0H-16" stroke="${SIL}" stroke-width="1.3"/><path d="M0 0l-5 -2.6v5.2Z" fill="${SIL}"/><path d="M-16 0l-3 -2.6M-16 0l-3 2.6" stroke="${SIL}" stroke-width="1"/></g>`;
  return svg(defsWG(), [
    rect('url(#sky)'), g('', Array.from({ length: 7 }, (_, i) => pine(i * 32 + 8, 128, between(R, 40, 60), '#2a4a2a'))), ground(128, '#4a5a2a'),
    g('filter="url(#rim)"', [fig(h), path(hoodOf(h), SIL), stroke(`M${r1(h.hands.L[0] + 3)} ${r1(h.hands.L[1] - 16)}Q${r1(h.hands.L[0] + 12)} ${r1(h.hands.L[1])} ${r1(h.hands.L[0] + 3)} ${r1(h.hands.L[1] + 16)}`, 2.2), stroke(`M${r1(h.hands.L[0] + 3)} ${r1(h.hands.L[1] - 16)}L${r1(h.hands.R[0])} ${r1(h.hands.R[1])}L${r1(h.hands.L[0] + 3)} ${r1(h.hands.L[1] + 16)}`, 0.5)]),
    `<g filter="url(#rim)" transform="rotate(-10 124 90)">${leaper(124, 98, 1.6)}</g>`,
    `<g transform="rotate(-10 124 90)">${stroke('M158 48C152 29 139 23 129 20M152 32l-13 -3M145 26l-3 -13M161 48C168 29 181 20 190 20M171 29l10 -10M177 23l3 -10', 1.8, '#fffbe0', 'filter="url(#glow)"')}</g>`,
    `<ellipse cx="128" cy="78" rx="44" ry="30" fill="none" stroke="#fffbe0" stroke-width="1" opacity=".75" stroke-dasharray="3 3"/>`,
    arrow(86, 62, -40), arrow(88, 100, 40), arrow(176, 108, 30), pool('g', 156, 36, 22, '#fffbe0', 0.6),
    sparkles(R, 14, 80, 30, 180, 120, '#ffffff', 2),
  ]);
}

/** WG instant 4: a great bear and an armored knight charging side by side the same way, both bathed in a beam of light. */
export function iwg4() {
  const R = rng(63004);
  const k = biped({ x: 50, ground: 128, h: 66, build: 1.2, stance: 1.8, armL: [-0.6, 0.6, -1.2, 1.2], armR: [1.0, 0.0, 2.0, -0.2] });
  const [hx, hy] = k.hands.R;
  return svg(defsWG(), [
    rect('url(#sky)'), beam(100, -10, 100, 128, 20, 80, '#fffbe0', 0.35), ground(128, '#4a5a2a'),
    g('filter="url(#rim)"', [fig(k), path(helmOf(k) + `M${r1(k.head[0])} ${r1(k.head[1] - 6)}c-4 -6 -12 -6 -16 0c5 -2 10 -1 13 3Z`, SIL), path(blade(hx, hy, -10, 30, 3), SIL), bearQ(132, 104, 1.5)]),
    eye(168, 77, 1.1, '#ffe04a'), path('M184 92l2 3 2 -3', 'none', 'stroke="#f0e8d0" stroke-width=".8"'),
    stroke('M20 90h-12M24 104h-14M100 80h-12M96 96h-14', 0.8, '#fffbe0', 'opacity=".6"'),
    sparkles(R, 20, 40, 10, 160, 120, '#ffffff', 2.2),
  ]);
}

/** WG instant 5: archers with drawn bows and two running wolves surging forward behind a glowing white banner bearing a golden sun. */
export function iwg5() {
  const R = rng(63005);
  const b = biped({ x: 56, ground: 128, h: 62, build: 1.0, stance: 1.5, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.4, -1.0, 0.6, -2.4] });
  const [hx, hy] = b.hands.R;
  const archer = (x, h) => { const a = biped({ x, ground: 112, h, build: 1.0, stance: 1.0, armL: [-1.1, 0.0, -2.2, -0.1], armR: [0.2, 0.1, -0.2, 0.0] }); const [bx, by] = a.hands.L; return fig(a) + path(hoodOf(a), SIL) + stroke(`M${r1(bx - 2)} ${r1(by - h * 0.26)}Q${r1(bx + 6)} ${r1(by)} ${r1(bx - 2)} ${r1(by + h * 0.26)}`, 1.4) + stroke(`M${r1(bx - 2)} ${r1(by - h * 0.26)}L${r1(a.hands.R[0])} ${r1(a.hands.R[1])}L${r1(bx - 2)} ${r1(by + h * 0.26)}`, 0.4); };
  return svg(defsWG(), [
    rect('url(#sky)'), ground(128, '#4a5a2a'), path('M-6 112H206V128H-6Z', '#3a4a22'),
    g('filter="url(#rim)" opacity=".9"', [archer(110, 30), archer(136, 32), archer(162, 30), archer(188, 28)]),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL), wolfR(112, 118, 0.8), wolfR(166, 120, 0.75)]),
    eye(132, 108, 0.8, '#ffe04a'), eye(185, 110, 0.7, '#ffe04a'),
    stroke(`M${r1(hx)} ${r1(hy + 30)}V${r1(hy - 20)}`, 1.6), path(`M${r1(hx)} ${r1(hy - 20)}h30q-4 8 0 16h-30Z`, '#fffbe0', 'filter="url(#glow)"'), path(`M${r1(hx)} ${r1(hy - 20)}h30q-4 8 0 16h-30Z`, '#ffffff'),
    circ(hx + 14, hy - 12, 3.4, '#e8b040'), rays(hx + 14, hy - 12, 4.4, 6.4, 8, '#e8b040', 0.9, 1),
    sparkles(R, 14, 30, 20, 160, 110, '#ffffff', 2),
  ]);
}

/** WG instant 6: a huge white spirit stag bounding over the forest canopy, a trail of light and leaves behind it. */
export function iwg6() {
  const R = rng(63006);
  return svg(defsWG(), [
    rect('url(#sky)'), moon(40, 24, 12, '#fffbe0', 3),
    path('M-10 100C40 80 80 70 100 64', 'none', 'stroke="#fffbe0" stroke-width="14" opacity=".3" filter="url(#glow)"'),
    `<g filter="url(#glow)" opacity=".8">${stag(96, 72, 1.3).replaceAll(SIL, '#fffbe0')}</g><g>${stag(96, 72, 1.3).replaceAll(SIL, '#f8f4e8')}</g>`,
    `<g transform="translate(96 72) scale(1.3)" fill="none" stroke="#ffffff" stroke-width=".6" opacity=".8"><path d="M-20 0L-18 -12L-4 -14L10 -12L16 -4"/></g>`,
    g('', Array.from({ length: 10 }, (_, i) => oak(R, i * 22, 140, between(R, 40, 56), '#1e3a1e'))),
    path(Array.from({ length: 14 }, () => { const x = between(R, 0, 110), y = between(R, 50, 110); return `M${r1(x)} ${r1(y)}q3 -3 6 0q-3 3 -6 0Z`; }).join(''), '#c8ff8a'),
    sparkles(R, 24, 0, 20, 200, 110, '#ffffff', 2.2),
  ]);
}

/** WG instant 8+: a colossal guardian of mossy stone bracing a great dome of light with both hands, fire bursting harmlessly against its outside over the city. */
export function iwg8() {
  const R = rng(63008);
  const gd = biped({ x: 100, ground: 150, h: 120, build: 1.4, stance: 0.8, armL: [-0.6, -1.2, -0.8, -2.6], armR: [0.6, -1.2, 0.8, -2.6] });
  const ty = Math.min(gd.hands.L[1], gd.hands.R[1]) - 4;
  const ry = 128 - ty;
  const cracks = `M${r1(gd.head[0] - 14)} ${r1(gd.shoulderY + 14)}l6 10l-4 10M${r1(gd.head[0] + 10)} ${r1(gd.shoulderY + 20)}l-4 12l6 8M${r1(gd.head[0] - 4)} ${r1(gd.hipY - 6)}l4 -8`;
  const leaves = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI, x = gd.head[0] + Math.cos(a) * 22, y = gd.shoulderY + 2 - Math.sin(a) * 8 + (i % 2) * 3; return `M${r1(x)} ${r1(y)}q3 -4 6 0q-3 4 -6 0Z`; }).join('');
  const hits = [[-0.4], [0.3], [0.75], [-0.8]].map(([t]) => { const a = -Math.PI / 2 + t; return [100 + Math.cos(a) * 96, 128 + Math.sin(a) * ry]; });
  return svg(defsWG(), [
    rect('url(#sky)'),
    g('filter="url(#rim)"', [`<g fill="#3a4a34">${gd.far}${gd.near}</g>`]),
    stroke(cracks, 1, '#1e2a1a'), path(leaves, '#6ac83a'), eye(gd.head[0] - 3, gd.head[1], 1.3, '#e8ffb0'), eye(gd.head[0] + 3, gd.head[1], 1.3, '#e8ffb0', -1),
    `<path d="M4 128A96 ${r1(ry)} 0 0 1 196 128Z" fill="#fffbe0" fill-opacity=".14" stroke="#fffbe0" stroke-width="2.4" filter="url(#glow)"/><path d="M4 128A96 ${r1(ry)} 0 0 1 196 128" fill="none" stroke="#ffffff" stroke-width="1.2"/>`,
    ...[gd.hands.L, gd.hands.R].map(([x, y]) => pool(`hd${r1(x)}`, x, y - 2, 10, '#ffffff', 0.8)).join(''),
    ground(128, '#4a5a2a'), path('M10 128V114h8v-6h6v6h10v-10l5 -6 5 6v16h12v-8h8v8h10V128ZM140 128V116h10v-8l5 -6 5 6v8h10v-6h8v6h12V128Z', '#2a3a1a'), path('M20 118h3v3h-3ZM46 116h3v3h-3ZM158 118h3v3h-3Z', '#ffd890'),
    ...hits.map(([x, y], i) => { const ox = x + (x - 100) * 0.25, oy = y - 22; return beam(ox + (x < 100 ? -14 : 14), oy - 20, ox, oy, 0.5, 4, 'url(#fire)', 0.7) + pool(`f${i}`, x, y - 2, 12, '#ffb04a', 0.9) + path(flames(R, 3, x - 6, x + 6, y, 4, 8, 2, 4), 'url(#fire)'); }).join(''),
    sparkles(R, 24, 20, 20, 190, 126, '#ffffff', 2.2),
  ]);
}

/* ------------------------------------------------------------------ blue-green */

/** UG instant 1: a knight caught in a swirl of water and leaves, shrinking into a startled frog. */
export function iug1() {
  const R = rng(64001);
  const k = biped({ x: 80, ground: 126, h: 56, build: 1.1, stance: 1.0, armL: [-1.0, -0.6, -1.6, -1.4], armR: [1.0, -0.6, 1.6, -1.4] });
  const frog = 'M124 126q0 -10 12 -12q12 0 14 10l-4 2l-2 -4l-4 4h-8l-2 -4l-4 4ZM132 114a3 3 0 1 0 .01 0ZM142 114a3 3 0 1 0 .01 0Z';
  return svg(defsUG(), [
    rect('url(#sky)'), ground(126, '#1a3a2a'),
    `<g opacity=".45" filter="url(#rim)">${fig(k)}${path(helmOf(k), SIL)}</g>`,
    vortex(106, 96, 32, '#d8fff0', 6, 1.2),
    path(Array.from({ length: 10 }, (_, i) => { const a = i * 0.7, x = 106 + Math.cos(a) * (14 + i * 2), y = 96 + Math.sin(a) * (10 + i * 1.6); return `M${r1(x)} ${r1(y)}q3 -3 6 0q-3 3 -6 0Z`; }).join(''), '#8ae85a'),
    g('filter="url(#rim)"', [path(frog, SIL)]), eye(132, 114, 0.8, '#ffe04a'), eye(142, 114, 0.8, '#ffe04a', -1),
    specks(R, 30, 60, 50, 150, 126, '#d8fff0', 0.3, 1),
  ]);
}

/** UG instant 2: a river spout of water and leaves snapping up from a stream to snatch a hawk out of the air. */
export function iug2() {
  const R = rng(64002);
  const spout = 'M80 126C78 100 94 80 100 60C106 44 118 40 126 46C118 48 114 56 116 64C110 80 104 100 110 126Z';
  return svg([...defsUG(), lin('wat', [[0, '#d8fff0', 0.9], [1, '#2a8a8a', 0.8]], 0, 1)], [
    rect('url(#sky)'), ground(118, '#1a3a2a'), path('M-6 118H206V126H-6Z', '#2a6a7a'),
    path(spout, 'url(#wat)'), stroke('M100 60C106 44 118 40 126 46', 1.4, '#ffffff'),
    path(Array.from({ length: 8 }, (_, i) => `M${r1(90 + (i % 3) * 6)} ${r1(110 - i * 8)}q3 -3 6 0q-3 3 -6 0Z`).join(''), '#6ac83a'),
    `<g filter="url(#rim)">${bird(124, 40, 0.8)}</g>`, eye(140, 38, 0.6, '#ffe04a'),
    specks(R, 30, 70, 30, 140, 118, '#ffffff', 0.4, 1.2),
  ]);
}

/** UG instant 3: a lizard swelling to giant size in a burst of green light, spiny back arched and legs splayed, soldiers cowering in its shadow. */
export function iug3() {
  const R = rng(64003);
  const body = smooth([[48, 112], [60, 98], [90, 92], [124, 94], [146, 102], [140, 112], [100, 116], [64, 116]]);
  const head = 'M142 98L160 94L180 98L186 102L176 106L150 108Z';
  const tail = taper([[50, 108, 8], [30, 112, 5], [14, 106, 3], [8, 96, 1.4]]);
  const legs = taper([[70, 112, 6], [60, 120, 4.4], [54, 128, 3]]) + taper([[82, 112, 6], [88, 122, 4.4], [94, 128, 3]]) + taper([[120, 112, 6], [112, 122, 4.4], [106, 128, 3]]) + taper([[132, 110, 6], [142, 120, 4.4], [150, 128, 3]]);
  const toes = [54, 94, 106, 150].map((x) => `M${x} 128l-4 1M${x} 128l0 2M${x} 128l4 1`).join('');
  const spines = Array.from({ length: 9 }, (_, i) => `M${66 + i * 9} ${r1(97 - Math.sin((i / 8) * Math.PI) * 4)}l3 -7l3 7`).join('');
  return svg(defsUG(), [
    rect('url(#sky)'), ground(128, '#1a3a2a'), pool('g', 100, 100, 70, '#8aff6a', 0.4),
    `<ellipse cx="100" cy="131" rx="80" ry="6" fill="#000" opacity=".4"/>`,
    g('filter="url(#rim)"', [solid(body + head + tail + legs + spines, SIL), stroke(toes, 1)]),
    eye(166, 99, 1.1, '#ffe04a'), stroke('M186 102l6 -1M186 102l6 2', 0.7, '#ff6a6a'),
    troop(R, 160, 198, 128, 9, '#0a1a14'),
    rays(100, 100, 40, 80, 16, '#d8fff0', 0.8, 0.35), sparkles(R, 16, 20, 40, 180, 126, '#d8fff0', 2),
  ]);
}

/** UG instant 4: a colossal sea turtle surfacing beneath a ship, lifting it clear of the water on its shell, flippers breaking the waves. */
export function iug4() {
  const R = rng(64004);
  const shell = 'M30 112Q46 62 100 58Q154 62 170 112Z';
  const plates = 'M62 78L80 96L120 96L138 78M80 96L74 112M120 96L126 112M100 60V96';
  const head = taper([[166, 104, 10], [180, 96, 8], [186, 88, 7]]) + smooth([[180, 84], [190, 80], [198, 84], [198, 92], [190, 94], [182, 92]]);
  const flippers = 'M40 108Q20 100 6 112Q24 114 40 114ZM160 110Q178 116 186 128Q168 124 156 114Z';
  return svg(defsUG(), [
    rect('url(#sky)'), ground(112, '#0e2a3a'),
    g('filter="url(#rim)"', [path(shell + flippers, SIL), solid(head, SIL)]), stroke(plates, 1, '#4a8a6a'),
    path('M196 90l2 1', 'none', 'stroke="#d8fff0" stroke-width=".8"'), eye(190, 86, 0.9, '#ffe04a'),
    boat(100, 56, 1.4, -4),
    path('M2 112q8 -6 16 -2M170 108q10 -6 20 2M60 112q10 -4 20 0', 'none', 'stroke="#ffffff" stroke-width="1.4"'), ...[0, 1, 2].map((k) => stroke(`M${20 + k * 70} 118q10 -2 20 0`, 0.8, '#d8fff0')).join(''),
    specks(R, 40, 0, 80, 200, 112, '#ffffff', 0.4, 1.2),
  ]);
}

/** UG instant 5: a giant hand of twisted vines and water rising from a lake to pluck a soldier from the shore. */
export function iug5() {
  const R = rng(64005);
  const arm = taper([[120, 140, 22], [118, 100, 18], [110, 70, 14]]);
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k) => taper([[110 + k * 6, 70, 6], [100 + k * 8, 50, 4.4], [90 + k * 6, 44, 3]])).join('') + taper([[118, 76, 6], [124, 60, 4], [118, 52, 3]]);
  const s = biped({ x: 0, ground: 0, h: 30, build: 1.0, stance: 1.4, armL: [-1.2, -0.6, -2, -1.4], armR: [1.2, -0.6, 2, -1.4] });
  return svg([...defsUG(), lin('wat', [[0, '#d8fff0', 0.8], [1, '#2a8a8a', 0.8]], 0, 1)], [
    rect('url(#sky)'), ground(116, '#0e2a3a'), path('M-6 116H60L50 146H-6Z', '#1a3a2a'),
    path(arm + fingers, 'url(#wat)'), stroke('M120 140q-6 -30 0 -60M112 130q8 -20 2 -40M106 100l-8 -6', 1.4, '#3a6a2a'), stroke(arm.split('Z')[0], 0.6, '#ffffff', 'opacity=".5"'),
    `<g filter="url(#rim)" transform="translate(96 44) rotate(-20)">${fig(s)}</g>`,
    path(Array.from({ length: 8 }, () => { const x = between(R, 96, 128), y = between(R, 50, 120); return `M${r1(x)} ${r1(y)}q3 -3 6 0q-3 3 -6 0Z`; }).join(''), '#6ac83a'),
    specks(R, 40, 80, 30, 150, 116, '#ffffff', 0.4, 1.2), troop(R, 0, 48, 116, 10, '#0a1a14'),
  ]);
}

/** UG instant 6: a tide of green water rolling through a forest, stags and fish swept along together in its glow. */
export function iug6() {
  const R = rng(64006);
  const fish = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})">${path('M-6 0q6 -5 12 0q-6 5 -12 0ZM-6 0l-4 -3v6Z', SIL)}</g>`;
  return svg([...defsUG(), lin('tide', [[0, '#d8fff0', 0.9], [1, '#2a8a6a', 0.8]], 1, 0)], [
    rect('url(#sky)'), g('', Array.from({ length: 9 }, (_, i) => pine(i * 24 + 6, 126, between(R, 40, 66), '#0e2a1a'))), ground(126, '#1a3a2a'),
    path('M-6 126C20 60 60 40 100 44C130 48 140 64 132 74C124 66 114 68 118 78C104 78 100 96 108 126Z', 'url(#tide)', 'opacity=".9"'), stroke('M100 44C130 48 140 64 132 74', 1.6, '#ffffff'),
    `<g filter="url(#rim)">${stag(50, 92, 1.0)}${stag(80, 70, 0.8)}</g>`,
    fish(30, 70, -20), fish(64, 104, 10), fish(100, 60, -30), fish(90, 90, 20),
    troop(R, 140, 200, 126, 12, '#0a1a14'),
    specks(R, 40, 0, 40, 140, 126, '#ffffff', 0.4, 1.2),
  ]);
}

/* ------------------------------------------------------------------ white-red */

/** WR instant 1: a soldier raising a flaming sword and roaring a battle cry. */
export function iwr1() {
  const R = rng(65001);
  const s = biped({ x: 96, ground: 128, h: 74, build: 1.15, stance: 1.4, armL: [-0.8, 0.4, -1.6, 0.8], armR: [0.4, -1.1, 0.6, -2.5] });
  const [hx, hy] = s.hands.R;
  return svg(defsWR(), [
    rect('url(#sky)'), ground(128, '#3a1a0a'),
    g('filter="url(#rim)"', [fig(s), path(helmOf(s) + `M${r1(s.head[0])} ${r1(s.head[1] - 6)}c4 -6 12 -6 14 0c-5 -2 -9 -1 -12 3Z`, SIL), path(blade(hx, hy, -84, 40, 3.4), SIL)]),
    path(flames(R, 6, hx - 4, hx + 6, hy - 6, 8, 16, 3, 5), 'url(#fire)', `transform="rotate(-6 ${r1(hx)} ${r1(hy)})"`), pool('f', hx + 2, hy - 24, 20, '#ffb04a', 0.6),
    stroke(`M${r1(s.head[0] + 6)} ${r1(s.head[1] + 2)}l10 -2M${r1(s.head[0] + 6)} ${r1(s.head[1] + 4)}l10 4`, 0.8, '#fff4d0', 'opacity=".7"'),
    sparkles(R, 14, 50, 10, 150, 110, '#fff4d0', 2), specks(R, 20, 0, 0, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** WR instant 2: two duelling knights' blades meeting in a burst of white light and red sparks. */
export function iwr2() {
  const R = rng(65002);
  const a = biped({ x: 60, ground: 128, h: 64, build: 1.15, stance: 1.5, armL: [-0.6, 0.6, -1.0, 1.4], armR: [1.0, -0.4, 2.0, -0.8] });
  const b = biped({ x: 140, ground: 128, h: 64, build: 1.15, stance: 1.5, armL: [1.0, -0.4, 2.0, -0.8], armR: [0.6, 0.6, 1.0, 1.4] });
  return svg(defsWR(), [
    rect('url(#sky)'), ground(128, '#3a1a0a'),
    g('filter="url(#rim)"', [fig(a), path(helmOf(a), SIL), fig(b), path(helmOf(b), SIL), path(blade(a.hands.R[0], a.hands.R[1], -40, 32, 3), SIL), path(blade(b.hands.L[0], b.hands.L[1], -140, 32, 3), SIL)]),
    pool('x', 100, 56, 22, '#ffffff', 0.95), rays(100, 56, 4, 24, 14, '#fff4d0', 1, 0.9),
    ...Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2; return stroke(`M100 56l${r1(Math.cos(t) * 14)} ${r1(Math.sin(t) * 10 + 6)}`, 0.8, '#ff6a2a'); }).join(''),
    specks(R, 20, 0, 0, 200, 126, '#ffb050', 0.3, 1),
  ]);
}

/** WR instant 3: a cavalry charge led by a rider holding a blazing banner, dust and embers flying. */
export function iwr3() {
  const R = rng(65003);
  const horse = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + taper([[12, 2, 4], [22, 8, 3], [28, 6, 2.4]]) + taper([[8, 2, 4], [14, 12, 3], [22, 14, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.4], [-32, 12, 2.4]]) + taper([[-12, 2, 5], [-16, 12, 3.4], [-22, 16, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2], [-34, 6, 1]]) + taper([[0, -14, 5], [0, -26, 4.4], [-2, -30, 3.6]]) + 'M-2 -37a3.6 3.6 0 1 0 .01 0Z', SIL)}</g>`;
  return svg(defsWR(), [
    rect('url(#sky)'), ground(128, '#3a1a0a'),
    path(cloud(20, 120, 20) + cloud(50, 124, 16), '#c8a070', 'opacity=".5" filter="url(#smoke)"'),
    `<g filter="url(#rim)">${horse(130, 112, 1.3)}${horse(80, 116, 1.0)}${horse(44, 118, 0.8)}</g>`,
    stroke('M128 74V30', 1.6), path('M128 30h26q-4 8 0 16h-26Z', 'url(#fire)'), path(flames(R, 4, 128, 152, 30, 6, 14, 3, 6), 'url(#fire)'),
    specks(R, 40, 0, 20, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** WR instant 4: a knight raising a polished kite shield, a dragon's fire breath splitting on it and curling back at the dragon. */
export function iwr4() {
  const R = rng(65004);
  const k = biped({ x: 46, ground: 128, h: 64, build: 1.15, stance: 1.5, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.0, -0.2, 1.6, -0.8] });
  const [hx, hy] = k.hands.R, sx = hx + 6, sy = hy;
  const shield = `M${r1(sx - 9)} ${r1(sy - 16)}Q${r1(sx)} ${r1(sy - 20)} ${r1(sx + 9)} ${r1(sy - 16)}L${r1(sx + 8)} ${r1(sy + 4)}Q${r1(sx + 5)} ${r1(sy + 16)} ${r1(sx)} ${r1(sy + 24)}Q${r1(sx - 5)} ${r1(sy + 16)} ${r1(sx - 8)} ${r1(sy + 4)}Z`;
  const head = 'M150 30L170 24L192 30L184 38L196 42L174 44L156 40Z';
  return svg([...defsWR(), lin('br', [[0, '#f0601e'], [1, '#fff6c4']], 1, 0)], [
    rect('url(#sky)'), ground(128, '#3a1a0a'),
    g('filter="url(#rim)"', [fig(k), path(helmOf(k), SIL), path(taper([[204, 80, 20], [180, 50, 14], [164, 34, 10]]) + head + 'M164 26l-4 -10 10 6Z', SIL)]),
    path(`M152 36L${r1(sx + 10)} ${r1(sy - 14)}L${r1(sx + 10)} ${r1(sy + 12)}Z`, 'url(#br)', 'opacity=".9"'), path(flames(R, 6, sx + 14, 140, sy + 4, 4, 10, 3, 5), 'url(#fire)', 'opacity=".8"'),
    stroke(`M${r1(sx + 10)} ${r1(sy - 14)}Q${r1(sx + 30)} ${r1(sy - 50)} 150 20`, 4, 'url(#fire)', 'opacity=".85"'), stroke(`M${r1(sx + 10)} ${r1(sy + 12)}Q${r1(sx + 50)} ${r1(sy + 40)} 160 54`, 4, 'url(#fire)', 'opacity=".85"'),
    pool('hit', sx + 6, sy - 2, 18, '#fff6c4', 0.9),
    path(shield, '#e8d8b0', `stroke="${SIL}" stroke-width="1.2"`), path(shield, '#ffffff', 'opacity=".4" filter="url(#glow)"'), stroke(`M${r1(sx)} ${r1(sy - 16)}V${r1(sy + 20)}M${r1(sx - 7)} ${r1(sy - 6)}H${r1(sx + 7)}`, 1.2, '#c8a060'),
    eye(174, 30, 1.2, '#ff4a1a'),
    specks(R, 30, 40, 20, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** WR instant 5: a blazing phoenix diving through an enemy line, wings trailing white fire. */
export function iwr5() {
  const R = rng(65005);
  return svg(defsWR(), [
    rect('url(#sky)'), ground(128, '#3a1a0a'),
    path('M20 10C60 40 80 70 100 90', 'none', 'stroke="#ffb04a" stroke-width="18" opacity=".35" filter="url(#glow)"'),
    `<g transform="translate(100 88) rotate(30)">${solid(spreadWing(0, 0, 50, 26, -1) + spreadWing(4, 0, 50, 26, 1) + smooth([[-6, 4], [0, -2], [10, -2], [16, 2], [10, 6], [-2, 8]]) + 'M14 -2L22 0L14 4Z' + taper([[-6, 4, 4], [-30, 10, 10], [-40, 16, 2]]), 'url(#fire)')}</g>`,
    pool('p', 100, 88, 30, '#fff6c4', 0.7),
    troop(R, 20, 90, 128, 12, '#1a0a04'), troop(R, 120, 196, 128, 12, '#1a0a04'),
    ...[[96, 124, -70], [114, 124, 70]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 14 }))}</g>`).join(''),
    path(flames(R, 8, 80, 130, 128, 8, 20, 4, 7), 'url(#fire)'),
    specks(R, 40, 20, 20, 200, 126, '#fff4d0', 0.3, 1.2),
  ]);
}

/** WR instant 6: catapults hurling blazing white stones over a wall onto a horned demon army. */
export function iwr6() {
  const R = rng(65006);
  const cat = (x) => `<path d="M${x - 12} 128L${x - 8} 116H${x + 8}L${x + 12} 128ZM${x} 116L${x + 16} 92" fill="${SIL}" stroke="${SIL}" stroke-width="2"/><circle cx="${x - 6}" cy="128" r="3" fill="${SIL}"/><circle cx="${x + 6}" cy="128" r="3" fill="${SIL}"/>`;
  return svg(defsWR(), [
    rect('url(#sky)'), ground(128, '#3a1a0a'),
    cat(24), cat(56),
    ...[[100, 40], [140, 30], [170, 54]].map(([x, y], i) => stroke(`M${40 + i * 10} 92Q${r1((40 + x) / 2)} ${y - 40} ${x} ${y}`, 3, '#fff4d0', 'opacity=".5"') + `<circle cx="${x}" cy="${y}" r="9" fill="#fff4d0" opacity=".5" filter="url(#glow)"/><circle cx="${x}" cy="${y}" r="5" fill="#ffffff"/>`).join(''),
    path('M80 128V108h40V128Z', '#2a1408', `stroke="${SIL}" stroke-width="1"`), path(Array.from({ length: 5 }, (_, i) => `M${82 + i * 8} 108v-4h4v4`).join(''), '#2a1408'),
    ...Array.from({ length: 6 }, (_, i) => { const x = 130 + i * 12, b = biped({ x, ground: 128, h: 22, build: 1.2 }); return fig(b) + path(horns(b, 1.2), SIL); }).join(''),
    pool('h', 160, 110, 26, '#ffb04a', 0.6), path(flames(R, 6, 130, 196, 128, 6, 14, 3, 6), 'url(#fire)'),
    specks(R, 30, 0, 0, 200, 126, '#ffb050', 0.3, 1.2),
  ]);
}

/** WR instant 7: a column of sunfire crashing down onto a battlefield, a line of knights raising their swords in it. */
export function iwr7() {
  const R = rng(65007);
  const knights = [40, 64, 136, 160].map((x) => biped({ x, ground: 128, h: 40, build: 1.1, stance: 1.0, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.3, -1.1, 0.4, -2.4] }));
  return svg(defsWR(), [
    rect('url(#sky)'), path(cloud(100, 6, 60), '#fff4d0', 'opacity=".6" filter="url(#glow)"'),
    beam(100, -10, 100, 128, 16, 40, '#fff4d0', 0.6), beam(100, -10, 100, 128, 6, 14, '#ffffff', 0.8),
    ground(128, '#3a1a0a'), `<ellipse cx="100" cy="128" rx="50" ry="6" fill="#ffd08a" opacity=".7" filter="url(#glow)"/>`,
    g('filter="url(#rim)"', knights.map((k) => fig(k) + path(helmOf(k), SIL) + path(blade(k.hands.R[0], k.hands.R[1], -86, 18, 2), SIL))),
    path(flames(R, 8, 70, 130, 128, 8, 22, 4, 8), 'url(#fire)'), rays(100, 120, 20, 90, 18, '#fff4d0', 0.8, 0.4),
    specks(R, 40, 0, 0, 200, 126, '#fff4d0', 0.3, 1.2),
  ]);
}

/** WR instant 8+: a towering angel swinging a flaming sword that cleaves a mountain in two. */
export function iwr8() {
  const R = rng(65008);
  const a = biped({ x: 56, ground: 136, h: 108, build: 1.1, robe: 1, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.0, 0.0, 2.0, 0.2] });
  const [hx, hy] = a.hands.R;
  const wl = featherWing ? spreadWing(a.head[0] - 8, a.shoulderY + 6, 60, 40, -1) : '', wr = spreadWing(a.head[0] + 8, a.shoulderY + 6, 60, 40, 1);
  return svg(defsWR(), [
    rect('url(#sky)'),
    `<g transform="rotate(-8 140 128)">${path('M100 128L136 40L140 128Z', '#2a1408')}</g>`, `<g transform="rotate(8 160 128)">${path('M144 128L146 40L190 128Z', '#2a1408')}</g>`,
    path('M140 40L142 128', 'none', 'stroke="#ffd08a" stroke-width="3" filter="url(#glow)"'),
    g('filter="url(#rim)"', [solid(wl + wr, '#2a1408'), fig(a), path(hoodOf(a), SIL)]),
    `<path d="${blade(hx, hy, 12, 70, 6)}" fill="url(#fire)" filter="url(#glow)"/><path d="${blade(hx, hy, 12, 70, 3)}" fill="#fff6c4"/>`,
    ground(128, '#3a1a0a'), troop(R, 100, 200, 128, 8, '#1a0a04'),
    path(flames(R, 6, 120, 160, 128, 8, 18, 4, 7), 'url(#fire)'),
    specks(R, 40, 0, 0, 200, 126, '#fff4d0', 0.3, 1.2),
  ]);
}
