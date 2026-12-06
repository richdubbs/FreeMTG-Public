// Enchantments, part 2: black and red, one scene per cost (1-8). Enchantments are lasting magic: curses, pacts, auras, sigils.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, eye, moon, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, glyph, tendrils, rays, sparkles, troop } from './spellkit.mjs';

const defsB = () => [lin('sky', [[0, '#05020a'], [0.55, '#2a1034'], [1, '#5a2a4e']]), fireGrad(), rimFilter('rim', '#d8b0ff', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsR = () => [lin('sky', [[0, '#14060a'], [0.55, '#661a10'], [1, '#f07a2a']]), fireGrad(), rimFilter('rim', '#ffc890', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const deadTree = (x, gy, h, dir = 1) => solid(taper([[x, gy, h * 0.12], [x + dir * h * 0.05, gy - h * 0.5, h * 0.08], [x - dir * h * 0.04, gy - h, h * 0.03]]) + taper([[x + dir * h * 0.04, gy - h * 0.55, h * 0.05], [x + dir * h * 0.3, gy - h * 0.75, h * 0.03], [x + dir * h * 0.5, gy - h * 0.72, h * 0.015]]) + taper([[x, gy - h * 0.7, h * 0.04], [x - dir * h * 0.22, gy - h * 0.9, h * 0.02], [x - dir * h * 0.3, gy - h * 1.0, h * 0.01]]) + taper([[x + dir * h * 0.25, gy - h * 0.73, h * 0.02], [x + dir * h * 0.32, gy - h * 0.92, h * 0.01]]), SIL);
const bat = (x, y, s) => `M${r1(x)} ${r1(y)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0q${r1(2 * s)} 0 ${r1(3 * s)} ${r1(2 * s)}q${r1(2 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(3 * s)} ${r1(-2 * s)} ${r1(5 * s)} 0q${r1(1 * s)} ${r1(-2 * s)} ${r1(3 * s)} ${r1(-2 * s)}q${r1(-4 * s)} ${r1(-3 * s)} ${r1(-8 * s)} 0Z`;
const house = (x, gy, w, h) => `M${r1(x)} ${r1(gy)}V${r1(gy - h)}L${r1(x + w / 2)} ${r1(gy - h - w * 0.5)}L${r1(x + w)} ${r1(gy - h)}V${r1(gy)}Z`;
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const fireRune = (x, y, r, col = '#ffb040') => `<g filter="url(#glow)" opacity=".8">${glyph(x, y, r, '#ff6a1a', 8)}</g>${glyph(x, y, r, col, 8)}`;
const ghost = (x, y, s, a = 0, col = '#d8c0ff') => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity=".75"><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" filter="url(#glow)"/><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" opacity=".8"/><ellipse cx="-2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="0" cy="0" rx="1.2" ry="2" fill="#1a0820"/></g>`;

/* ------------------------------------------------------------------ black */

/** B enchantment 1: a cloth poppet stuck with pins hangs by a thread from a dead branch, a violet curse-thread trailing from it to a distant lit cottage. */
export function eb1() {
  const R = rng(91001);
  const doll = smooth([[106, 68], [95, 69, 0], [95, 74, 0], [104, 75], [103, 86], [99, 97, 0], [106, 97, 0], [110, 89], [114, 97, 0], [121, 97, 0], [117, 86], [116, 75], [125, 74, 0], [125, 69, 0], [114, 68]]) + `M110 54a7 7 0 1 0 .01 0Z`;
  const pins = [[101, 80, 90, 74], [118, 84, 130, 80], [110, 62, 104, 50], [112, 78, 124, 66]];
  return svg(defsB(), [
    rect('url(#sky)'), moon(40, 26, 9, '#e8d0f0', 3), ridge(R, 112, 4, 6, '#1e0e24'), ground(124, '#120814'),
    path(house(160, 114, 16, 10), '#1a0c1c'), path('M166 108h4v4h-4Z', '#ffd890', 'opacity=".8"'),
    stroke('M118 82Q144 96 166 110', 0.8, '#c88aff', 'stroke-dasharray="2 2.5" opacity=".9"'),
    pool('aura', 110, 76, 34, '#a86aff', 0.6),
    g('filter="url(#rim)"', [deadTree(26, 126, 110, 1), solid(taper([[30, 44, 5], [70, 36, 3.4], [112, 30, 2], [130, 32, 1]])), path(doll, SIL)]),
    stroke('M110 32V47', 0.6, '#c8b0d8'),
    stroke('M106 61l2 2m0 -2l-2 2M112 61l2 2m0 -2l-2 2', 0.7, '#e0b8ff'), stroke('M104 74q6 3 12 0', 0.6, '#c88aff', 'stroke-dasharray="1.2 1.2"'),
    ...pins.map(([x0, y0, x1, y1]) => stroke(`M${x0} ${y0}L${x1} ${y1}`, 0.7, '#d8d0e0') + circ(x1, y1, 1.4, '#e04a8a')).join(''),
    specks(R, 24, 60, 20, 170, 120, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** B enchantment 2: a traveler bowed nearly double on a dead road under the weight of a gaunt, clawed wraith riding his back, its bony arms locked around his neck. */
export function eb2() {
  const R = rng(91002);
  const t = biped({ x: 100, ground: 124, h: 60, build: 1.0, stance: 1.0, armL: [-0.2, 1.2, -0.1, 2.3], armR: [0.9, 0.9, 1.9, 1.2] });
  const u = t.unit, [hx, hy] = t.head, px = hx, py = t.hipY, ang = 32;
  const rot = ([x, y]) => { const a = (ang * Math.PI) / 180, dx = x - px, dy = y - py; return [px + dx * Math.cos(a) - dy * Math.sin(a), py + dx * Math.sin(a) + dy * Math.cos(a)]; };
  const [sx, sy] = rot(t.hands.R);
  const sk = 'M84 40C83 33 90 30 94 34C96 37 95 42 94 46L92 52L89 57L87 52L85 47Z';
  const hood = 'M80 50C76 36 84 26 94 28C99 30 100 36 97 40C95 33 88 31 86 38C84 44 86 54 90 60Z';
  const body = smooth([[84, 56], [80, 62], [76, 74], [72, 86], [62, 96, 0], [66, 92], [58, 102, 0], [64, 98], [56 , 108, 0], [70, 98], [80, 90], [86, 80], [90, 68], [92, 58]]);
  const armA = taper([[84, 60, 3.2], [88, 71, 2.4], [95, 77.5, 1.9], [104, 78, 1.5]]);
  const armB = taper([[88, 60, 3.2], [87, 74, 2.4], [91, 85, 1.9], [101, 87, 1.5]]);
  const clawA = 'M104 78q4 -1 6 -5M104 78q4 0 7 -1M104 78q4 1 6 3', clawB = 'M101 87q4 -1 6 -5M101 87q4 0 7 -1M101 87q4 1 6 3';
  const upper = `<clipPath id="tu"><rect x="-10" y="-10" width="220" height="${r1(py + 2 + 10)}"/></clipPath><clipPath id="tl"><rect x="-10" y="${r1(py - 2)}" width="220" height="200"/></clipPath>`;
  const W = `<g opacity=".95">${path(body + hood, '#9a7ad0', 'opacity=".55" filter="url(#glow)"')}${path(body, '#cbb6ee', 'opacity=".75"')}${path(armA + armB, '#e2d4f8')}${path(hood, '#7a5aa8')}${path(sk, '#c8b8dc')}${stroke(clawA + clawB, 1.0, '#f4ecff')}${path('M85.5 40l3.4 1.4l-3 1.2ZM93.6 40l-2.8 1.6l2.6 1Z', '#ff3a8a')}${stroke('M86 46.5l1.2 1.8M93 46.5l-1 1.8M88 53l1 1.2 1 -1.2', 0.5, '#3a2050')}${stroke('M80 70l-3 4M76 80l-3 4M70 88l-3 4', 0.6, '#f0e4ff', 'opacity=".6"')}</g>`;
  return svg(defsB(), [
    rect('url(#sky)'), moon(160, 28, 11, '#e0d0f0', 3), ridge(R, 104, 5, 5, '#24122c'), ridge(R, 114, 3, 7, '#180a1c'), ground(124, '#120814'),
    path('M70 124L100 104H112L150 124Z', '#2a1a2a', 'opacity=".7"'),
    g('filter="url(#rim)"', [deadTree(24, 126, 72, 1), deadTree(184, 126, 62, -1)]),
    pool('aura', 96, 74, 46, '#9a5aff', 0.55),
    upper,
    g('filter="url(#rim)"', [`<g clip-path="url(#tl)">${fig(t)}</g>`, `<g clip-path="url(#tu)"><g transform="rotate(${ang} ${r1(px)} ${r1(py)})">${fig(t)}${path(cowl(t, 1), SIL)}</g></g>`, stroke(`M${r1(sx - 1)} ${r1(sy - 6)}L${r1(sx + 3)} 124`, 1.6)]),
    `<g transform="rotate(${ang} ${r1(px)} ${r1(py)})">${W}</g>`,
    specks(R, 26, 0, 10, 200, 120, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** B enchantment 3: a haunted stone well in a dead grove, violet mist pouring out of it and wailing ghosts spiraling up into the night. */
export function eb3() {
  const R = rng(91003);
  const well = 'M76 126V104H124V126ZM72 104h56v-5H72ZM78 99V66h4v33ZM118 99V66h4v33ZM70 68L100 52L130 68L126 70L100 57L74 70Z';
  const stones = 'M76 110h48M76 117h48M88 104v6M106 104v6M96 110v7M114 110v7M82 117v9M104 117v9';
  return svg(defsB(), [
    rect('url(#sky)'), moon(100, 26, 10, '#e8d8f8', 4), ridge(R, 106, 4, 6, '#22102a'), ground(124, '#120814'),
    pool('mist', 100, 96, 56, '#a86aff', 0.6),
    path(cloud(100, 88, 34) + cloud(84, 72, 22) + cloud(116, 60, 18), '#b88aff', 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [deadTree(24, 126, 92, 1), deadTree(178, 126, 86, -1), deadTree(48, 126, 52, -1), path(well, SIL)]),
    stroke(stones, 0.6, '#3a2a44'),
    `<ellipse cx="100" cy="99" rx="22" ry="2.6" fill="#d8b0ff" opacity=".9" filter="url(#glow)"/>`,
    ghost(92, 80, 1.0, -12), ghost(112, 64, 0.9, 16), ghost(88, 46, 0.75, -20), ghost(110, 32, 0.6, 10),
    stroke('M100 98C80 86 120 74 98 60C80 48 118 40 104 26', 0.8, '#e0c8ff', 'opacity=".6" stroke-dasharray="3 3"'),
    specks(R, 30, 30, 10, 170, 120, '#d8b0ff', 0.3, 1, 0.7),
  ]);
}

/** B enchantment 4: a hooded mortal clasping hands with a winged, horned demon over a violet sigil, a blood-sealed contract floating in fire above the handshake. */
export function eb4() {
  const R = rng(91004);
  const m = biped({ x: 64, ground: 124, h: 58, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.4, 0.4, 2.9, 0.3] });
  const d = biped({ x: 142, ground: 124, h: 74, build: 1.4, stance: 1.0, armL: [1.3, 0.7, 2.4, 1.0], armR: [0.6, 1.0, 0.9, 2.2] });
  const wing = membraneWing(d.head[0] + 6, d.shoulderY + 2, 50, 26, 1);
  const [cx, cy] = [(m.hands.R[0] + d.hands.L[0]) / 2, (m.hands.R[1] + d.hands.L[1]) / 2];
  return svg(defsB(), [
    rect('url(#sky)'), pool('back', 100, 70, 80, '#7a2a6a', 0.55), ridge(R, 108, 4, 6, '#22102a'), ground(124, '#120814'),
    `<ellipse cx="102" cy="126" rx="62" ry="9" fill="none" stroke="#c86aff" stroke-width="1.6" filter="url(#glow)"/><ellipse cx="102" cy="126" rx="62" ry="9" fill="none" stroke="#f0c8ff" stroke-width=".6"/>`,
    path('M102 117L130 133L66 121H138L74 133Z', 'none', 'stroke="#e0a8ff" stroke-width=".6"'),
    g('filter="url(#rim)"', [path(wing.skin, SIL), fig(d), path(horns(d, 1.3), SIL), path(taper([[d.head[0] - 8, d.hipY, 3], [d.head[0] - 22, d.hipY + 14, 2], [d.head[0] - 16, d.hipY + 30, 1]]), SIL), fig(m), path(cowl(m, 1), SIL)]),
    eye(d.head[0] - 2.4, d.head[1], 1.2, '#ff4a1a', -1),
    pool('hand', cx, cy, 14, '#ff6ad8', 0.8), stroke(`M${r1(cx - 8)} ${r1(cy - 4)}q8 10 16 0M${r1(cx - 8)} ${r1(cy + 4)}q8 -10 16 0`, 0.7, '#f0c8ff', 'opacity=".9"'),
    path(flames(R, 7, cx - 10, cx + 10, cy - 26, 6, 12, 3, 5), 'url(#fire)', 'opacity=".75"'),
    path(`M${r1(cx - 9)} ${r1(cy - 44)}h18v16q-3 -2 -6 0q-3 2 -6 0q-3 -2 -6 0Z`, '#e8d8b8', `stroke="#3a2a20" stroke-width=".5"`),
    stroke(`M${r1(cx - 6)} ${r1(cy - 40)}h12M${r1(cx - 6)} ${r1(cy - 37)}h12M${r1(cx - 6)} ${r1(cy - 34)}h8`, 0.5, '#6a4a3a'), circ(cx + 4, cy - 31, 2.2, '#c81a2a'),
    specks(R, 30, 0, 0, 200, 120, '#e0b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** B enchantment 5: a black plague-sigil hangs over a dying village, dripping sickly violet-green miasma onto the roofs as crows wheel above the withered fields. */
export function eb5() {
  const R = rng(91005);
  const village = house(20, 118, 18, 12) + house(42, 118, 14, 10) + 'M62 118V92h8v-6l4 -8 4 8v6h8v26Z' + house(92, 118, 20, 12) + house(118, 118, 16, 9) + house(140, 118, 18, 13) + house(164, 118, 14, 10) + house(182, 118, 16, 12);
  const crows = Array.from({ length: 9 }, () => bat(between(R, 20, 180), between(R, 64, 86), between(R, 0.4, 0.7))).join('');
  return svg(defsB(), [
    rect('url(#sky)'), pool('sig', 100, 36, 56, '#8a4aff', 0.6),
    `<g filter="url(#glow)" opacity=".9">${glyph(100, 36, 24, '#c86aff', 10)}</g>`, circ(100, 36, 16, '#07030a'), glyph(100, 36, 24, '#f0c8ff', 10),
    path('M100 24L108 42H92Z M100 30v10', 'none', 'stroke="#c88aff" stroke-width="1"'),
    ...[[84, 56, 40], [100, 60, 48], [116, 56, 40], [70, 50, 30], [130, 50, 30]].map(([x, y, h]) => path(taper([[x, y - 4, 2.6], [x + between(R, -3, 3), y + h * 0.5, 1.8], [x + between(R, -4, 4), y + h, 0.4]]), '#9aaa6a', 'opacity=".55"')).join(''),
    path(cloud(40, 96, 36) + cloud(100, 92, 40) + cloud(160, 96, 36), '#6a7a4a', 'opacity=".45" filter="url(#smoke)"'),
    ground(118, '#160a18'), g('filter="url(#rim)"', [path(village, SIL), path(crows, SIL)]),
    path('M28 108h3v3h-3ZM98 110h3v3h-3ZM146 108h3v3h-3Z', '#c8e88a', 'opacity=".7"'),
    path(cloud(30, 120, 30) + cloud(110, 122, 36) + cloud(180, 120, 28), '#8a9a5a', 'opacity=".4" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [Array.from({ length: 16 }, (_, i) => { const x = 4 + i * 12.5 + between(R, -3, 3), h = between(R, 10, 18), d = i % 2 ? 1 : -1; return solid(taper([[x, 142, 1.4], [x + d * 1, 140 - h * 0.6, 1.0], [x + d * between(R, 3, 7), 140 - h, 0.5]]) + taper([[x + d * 0.6, 140 - h * 0.4, 0.8], [x - d * 4, 140 - h * 0.55, 0.4]])); }).join('')]),
    specks(R, 40, 0, 40, 200, 130, '#c8e88a', 0.3, 0.9, 0.6),
  ]);
}

/** B enchantment 6: a vast violet rune circle burns in the sky over a graveyard, its light pulling skeletons up out of the open graves as ghosts circle the ring. */
export function eb6() {
  const R = rng(91006);
  const skel = (x, gy, h, arms, flip = 1, sink = 0) => { const b = biped({ x, ground: gy + sink, h, build: 0.85, stance: 0.7, ...arms }); const id = `sk${x}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(gy - 0.5 + 10)}"/></clipPath><g clip-path="url(#${id})" transform="translate(${x} 0) scale(${flip} 1) translate(${-x} 0)">${fig(b)}</g>` }; };
  const s1 = skel(58, 120, 40, { armL: [-0.6, -1.0, -0.6, -2.4], armR: [0.8, -0.8, 0.9, -2.2] }, 1, 10);
  const s2 = skel(104, 124, 48, { armL: [0.6, -1.0, 0.4, -2.6], armR: [0.6, -1.0, 0.5, -2.6] }, 1, 4);
  const s3 = skel(150, 120, 38, { armL: [0.9, 0.2, 1.4, -1.4], armR: [1.0, -0.6, 1.6, -1.8] }, 1, 14);
  const stones = 'M14 124V106a7 7 0 0 1 14 0V124ZM176 124V104h3v-6h4v6h3v20ZM34 124V112a5 5 0 0 1 10 0V124ZM186 124V112a5 5 0 0 1 10 0V124Z';
  return svg(defsB(), [
    rect('url(#sky)'), pool('ring', 100, 34, 70, '#9a4aff', 0.6),
    `<g filter="url(#glow)">${glyph(100, 34, 30, '#c86aff', 12)}</g>`, glyph(100, 34, 30, '#f4d8ff', 12), glyph(100, 34, 14, '#e0b0ff', 6),
    ...[[58, 102], [104, 104], [150, 104]].map(([x, y]) => beam(100, 50, x, y, 2, 14, '#b88aff', 0.22)).join(''),
    ghost(56, 40, 0.7, -14), ghost(146, 38, 0.7, 14), ghost(30, 70, 0.55, -8), ghost(172, 66, 0.55, 8),
    ridge(R, 108, 3, 6, '#22102a'), ground(120, '#140a18'),
    ...[58, 104, 150].map((x) => `<ellipse cx="${x}" cy="121" rx="15" ry="3" fill="#06020a"/>` + pool(`gr${x}`, x, 120, 16, '#c86aff', 0.6)).join(''),
    g('filter="url(#rim)"', [path(stones, SIL), s1.svg, s2.svg, s3.svg]),
    ...[s1, s2, s3].map(({ b }) => path(skullD(b.head[0], b.head[1] + 1, b.unit * 0.1), '#e0d0b8') + sockets(b.head[0], b.head[1] + 1, b.unit * 0.1, '#c86aff') + stroke(`M${r1(b.head[0] - 3)} ${r1(b.shoulderY + 4)}q3 1.5 6 0M${r1(b.head[0] - 3)} ${r1(b.shoulderY + 7)}q3 1.5 6 0M${r1(b.head[0] - 3)} ${r1(b.shoulderY + 10)}q3 1.5 6 0`, 0.6, '#c8b0d8')).join(''),
    path('M48 124h20v-2H48ZM94 126h20v-2H94Z', '#2a1a2a'),
    specks(R, 40, 0, 0, 200, 124, '#e0b0ff', 0.3, 1, 0.7),
  ]);
}

/** B enchantment 7: a vampire's castle on a crag wrapped in eternal night under a black eclipsed moon, bat swarms pouring out and thorned violet briars creeping over the land below. */
export function eb7() {
  const R = rng(91007);
  const castle = 'M64 92V56h8v-6h4v6h6V40l6 -12 6 12v52ZM94 92V48h10v-8l7 -16 7 16v8h10v44ZM128 92V60h6v-6h4v6h8V44l5 -10 5 10v48Z' + 'M60 100L74 86L90 92L110 84L130 92L150 86L168 100Z';
  const crag = 'M40 140L54 104L66 96L96 90L130 94L152 98L170 112L180 140Z';
  const briar = (x0, y0, x1, y1, seed) => { const Q = rng(seed); let d = '', px = x0, py = y0; const n = 8; for (let i = 1; i <= n; i++) { const nx = x0 + ((x1 - x0) * i) / n, ny = y0 + ((y1 - y0) * i) / n + between(Q, -4, 4); d += `M${r1(px)} ${r1(py)}Q${r1((px + nx) / 2 + between(Q, -4, 4))} ${r1((py + ny) / 2 + between(Q, -5, 5))} ${r1(nx)} ${r1(ny)}`; d += `M${r1(nx)} ${r1(ny)}l${r1(between(Q, -3, 3))} -3`; px = nx; py = ny; } return d; };
  return svg(defsB(), [
    rect('url(#sky)'), `<circle cx="110" cy="40" r="30" fill="#c86aff" opacity=".5" filter="url(#glow)"/>`, circ(110, 40, 26, '#05020a'), `<circle cx="110" cy="40" r="27" fill="none" stroke="#f0c8ff" stroke-width="1.4"/>`,
    rays(110, 40, 30, 54, 20, '#c88aff', 0.7, 0.45),
    ridge(R, 112, 5, 6, '#22102a'), ground(126, '#120814'),
    path(house(14, 128, 8, 5) + house(26, 128, 7, 4) + house(176, 128, 8, 5), '#1a0c1c'), path('M17 124h2v2h-2ZM179 124h2v2h-2Z', '#ffd890', 'opacity=".8"'),
    g('filter="url(#rim)"', [path(crag + castle, SIL)]), path('M70 66h3v4h-3ZM104 58h3v5h-3ZM110 70h3v5h-3ZM140 68h3v4h-3Z', '#e04a8a', 'opacity=".9"'),
    ...[[50, 120, 0, 132, 1], [150, 116, 200, 134, 2], [70, 130, 20, 140, 3], [140, 130, 180, 142, 4]].map(([a, b, c, d, s]) => stroke(briar(a, b, c, d, 9100 + s), 1.3, '#7a3aa8') + stroke(briar(a, b, c, d, 9100 + s), 0.5, '#e0b0ff', 'opacity=".7"')).join(''),
    path(Array.from({ length: 28 }, (_, i) => (i < 18 ? bat(between(R, 144, 196), between(R, 8, 80), between(R, 0.5, 1.0)) : bat(between(R, 4, 56), between(R, 10, 60), between(R, 0.4, 0.8)))).join(''), SIL, `stroke="#c88aff" stroke-width=".3"`),
    specks(R, 30, 0, 0, 200, 120, '#e0b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** B enchantment 8+: a colossal horned demon rises waist-deep behind the mountains, fists raised, holding heavy iron chains that bind tiny towns on the plain, a vast pact-sigil burning below. */
export function eb8() {
  const R = rng(91008);
  const d = biped({ x: 100, ground: 200, h: 150, build: 1.4, stance: 1.0, armL: [1.3, 0.3, 2.3, -0.7], armR: [1.3, 0.3, 2.3, -0.7] });
  const u = d.unit, [hx, hy] = d.head;
  const fists = [d.hands.L, d.hands.R].map(([x, y]) => `M${r1(x)} ${r1(y)}m-6 0a6 6.5 0 1 0 12 0a6 6.5 0 1 0 -12 0Z`).join('');
  const jaw = `M${r1(hx - u * 0.55)} ${r1(hy + u * 0.1)}L${r1(hx)} ${r1(hy + u * 0.85)}L${r1(hx + u * 0.55)} ${r1(hy + u * 0.1)}Z`;
  const ears = `M${r1(hx - u * 0.4)} ${r1(hy - u * 0.1)}L${r1(hx - u * 0.95)} ${r1(hy - u * 0.35)}L${r1(hx - u * 0.42)} ${r1(hy + u * 0.2)}ZM${r1(hx + u * 0.4)} ${r1(hy - u * 0.1)}L${r1(hx + u * 0.95)} ${r1(hy - u * 0.35)}L${r1(hx + u * 0.42)} ${r1(hy + u * 0.2)}Z`;
  const chain = (x0, y0, x1, y1, sag, n) => { let glow = '', links = ''; const pt = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]; glow = `M${r1(x0)} ${r1(y0)}` + Array.from({ length: 12 }, (_, i) => { const [x, y] = pt((i + 1) / 12); return `L${r1(x)} ${r1(y)}`; }).join(''); for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = pt(t), [x2, y2] = pt(Math.min(1, t + 0.01)), a = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI; links += i % 2 ? `<rect x="${r1(x - 3.4)}" y="${r1(y - 0.9)}" width="6.8" height="1.8" rx=".9" transform="rotate(${r1(a)} ${r1(x)} ${r1(y)})" fill="#1a1020" stroke="#e0b8ff" stroke-width=".5"/>` : `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="3.6" ry="2.4" transform="rotate(${r1(a)} ${r1(x)} ${r1(y)})" fill="none" stroke="#1a1020" stroke-width="1.8"/><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="3.6" ry="2.4" transform="rotate(${r1(a)} ${r1(x)} ${r1(y)})" fill="none" stroke="#e0b8ff" stroke-width=".5"/>`; } return stroke(glow, 5, '#c86aff', 'opacity=".5" filter="url(#glow)"') + links; };
  const [lx, ly] = d.hands.L, [rx, ry] = d.hands.R;
  return svg(defsB(), [
    rect('url(#sky)'), pool('back', 100, 60, 100, '#a84a8a', 0.55), rays(100, 50, 20, 130, 32, '#c88aff', 0.6, 0.3),
    g('filter="url(#rim)"', [fig(d), path(horns(d, 0.85) + fists + jaw + ears, SIL)]),
    eye(hx - u * 0.22, hy, 1.8, '#ff4a1a'), eye(hx + u * 0.22, hy, 1.8, '#ff4a1a', -1),
    stroke(`M${r1(hx - u * 0.3)} ${r1(hy + u * 0.5)}l${r1(u * 0.15)} ${r1(u * 0.12)}l${r1(u * 0.15)} -${r1(u * 0.12)}l${r1(u * 0.15)} ${r1(u * 0.12)}l${r1(u * 0.15)} -${r1(u * 0.12)}`, 0.7, '#ff6a3a'),
    peaks(R, 104, 10, 26, 8, '#1a0a20'), ridge(R, 110, 3, 6, '#160818'), ground(116, '#120814'),
    `<ellipse cx="100" cy="128" rx="80" ry="9" fill="none" stroke="#c86aff" stroke-width="2" filter="url(#glow)"/><ellipse cx="100" cy="128" rx="80" ry="9" fill="none" stroke="#f0c8ff" stroke-width=".7"/>`,
    path('M100 119L136 137L46 124H154L64 137Z', 'none', 'stroke="#e0a8ff" stroke-width=".7"'),
    path(house(40, 124, 7, 5) + house(49, 124, 6, 4) + 'M56 124v-10h3v10Z' + house(146, 124, 7, 5) + house(155, 124, 6, 4) + 'M141 124v-10h3v10Z' + house(8, 114, 6, 4) + house(186, 114, 6, 4), '#0b0a0c', 'stroke="#d8b0ff" stroke-width=".35"'),
    chain(lx, ly + 6, 50, 117, 6, 14), chain(rx, ry + 6, 150, 117, 6, 14), chain(lx - 3, ly + 4, 11, 108, 2, 8), chain(rx + 3, ry + 4, 189, 108, 2, 8),
    troop(R, 84, 116, 140, 6, '#0b0a0c'),
    specks(R, 40, 0, 0, 200, 120, '#e0b0ff', 0.3, 1, 0.6),
  ]);
}

/* ------------------------------------------------------------------ red */

/** R enchantment 1: a young warrior raising a sword wreathed in a lasting aura of flame, a burning rune glowing on the blade. */
export function er1() {
  const R = rng(92001);
  const w = biped({ x: 86, ground: 128, h: 70, build: 1.05, stance: 0.9, armL: [-0.5, 1.0, -0.9, 1.8], armR: [0.7, -0.9, 0.9, -2.0] });
  const [hx, hy] = w.hands.R, u = w.unit;
  return svg(defsR(), [
    rect('url(#sky)'), ridge(R, 104, 4, 5, '#4a160c'), ridge(R, 116, 3, 7, '#2a0c08'), ground(128, '#1a0806'),
    pool('aura', hx + 4, hy - 20, 40, '#ff8a2a', 0.65),
    g('filter="url(#rim)"', [fig(w), path(blade(hx, hy, -82, 44, 4), SIL), stroke(`M${r1(hx - 6)} ${r1(hy + 1)}L${r1(hx + 6)} ${r1(hy - 1)}`, 2.4)]),
    ...Array.from({ length: 9 }, (_, i) => { const t = 0.2 + i * 0.09, a = (-82 * Math.PI) / 180, x = hx + Math.cos(a) * 44 * t + between(R, -1.5, 1.5), y = hy + Math.sin(a) * 44 * t, s = between(R, 1.1, 1.9), side = i % 2 ? 1 : -1; return path(`M${r1(x - 3 * s)} ${r1(y + 2)}Q${r1(x + side * 6 * s)} ${r1(y - 4 * s)} ${r1(x + side * (4 + between(R, 0, 6)) * s)} ${r1(y - (9 + between(R, 0, 6)) * s)}Q${r1(x + side * 2)} ${r1(y - 2)} ${r1(x + 3 * s)} ${r1(y + 2)}Z`, 'url(#fire)', 'opacity=".9"'); }).join(''),
    stroke(`M${r1(hx + 1)} ${r1(hy - 14)}l2 -3l-2 -3l2 -3`, 0.8, '#fff6c4'),
    specks(R, 30, 60, 10, 160, 110, '#ffc060', 0.3, 1, 0.8),
  ]);
}

/** R enchantment 2: a hulking berserker roaring with both fists raised, a crown of rage-fire blazing around him and burning war-sigils glowing on his chest. */
export function er2() {
  const R = rng(92002);
  const b = biped({ x: 100, ground: 128, h: 72, build: 1.35, stance: 1.2, armL: [1.1, -0.5, 0.8, -1.9], armR: [1.1, -0.5, 0.8, -1.9] });
  const u = b.unit, [hx, hy] = b.head;
  return svg(defsR(), [
    rect('url(#sky)'), ridge(R, 108, 4, 6, '#3a1208'), ground(128, '#1a0806'),
    pool('rage', 100, 80, 60, '#ff5a1a', 0.75),
    path(flames(R, 22, 56, 144, 130, 20, 52, 6, 12), 'url(#fire)', 'opacity=".85"'),
    path(flames(R, 8, 70, 130, 100, 14, 30, 5, 9), 'url(#fire)', 'opacity=".6"'),
    g('filter="url(#rim)"', [fig(b), path(blade(b.hands.R[0], b.hands.R[1], -100, 16, 2.4), SIL), path(`M${r1(b.hands.R[0] - 2.6)} ${r1(b.hands.R[1] - 12)}q-7 3 -6 10q4 -2 7 -3Z`, SIL), path(`M${r1(hx - u * 0.6)} ${r1(hy - u * 0.3)}l-3 -5 4 3ZM${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}l3 -5 -4 3Z`, SIL)]),
    path(`M${r1(hx - u * 0.25)} ${r1(hy + u * 0.3)}h${r1(u * 0.5)}l-${r1(u * 0.1)} ${r1(u * 0.35)}h-${r1(u * 0.3)}Z`, '#ff6a1a'),
    eye(hx - u * 0.22, hy - u * 0.1, 0.9, '#ffd040'), eye(hx + u * 0.22, hy - u * 0.1, 0.9, '#ffd040', -1),
    `<g filter="url(#glow)" opacity=".8">${stroke(`M${r1(hx - u * 0.7)} ${r1(b.shoulderY + u * 0.6)}l${r1(u * 0.7)} ${r1(u * 0.8)}l${r1(u * 0.7)} -${r1(u * 0.8)}M${hx} ${r1(b.shoulderY + u * 1.6)}v${r1(u * 1.2)}M${r1(hx - u * 0.5)} ${r1(b.shoulderY + u * 2.2)}h${r1(u)}`, 1.4, '#ff6a1a')}</g>`,
    stroke(`M${r1(hx - u * 0.7)} ${r1(b.shoulderY + u * 0.6)}l${r1(u * 0.7)} ${r1(u * 0.8)}l${r1(u * 0.7)} -${r1(u * 0.8)}M${hx} ${r1(b.shoulderY + u * 1.6)}v${r1(u * 1.2)}M${r1(hx - u * 0.5)} ${r1(b.shoulderY + u * 2.2)}h${r1(u)}`, 0.6, '#fff0a0'),
    specks(R, 40, 30, 10, 170, 120, '#ffd060', 0.3, 1.1, 0.9),
  ]);
}

/** R enchantment 3: an eternal flame roaring in a stone brazier at a hilltop shrine between two pillars, a warrior kneeling before it with head bowed. */
export function er3() {
  const R = rng(92003);
  const k = kneelR(54, 120, 44, -1, { armL: [-0.6, 0.7, -1.2, 0.5], armR: [0.4, 1.0, 0.6, 1.9] });
  const shrine = 'M86 120V110h48v10ZM96 110l4 -14h20l4 14ZM90 96h40l-4 -8h-32Z' + 'M74 120V58h7v62ZM139 120V58h7v62ZM70 58h15v-5H70ZM135 58h15v-5h-15Z';
  return svg(defsR(), [
    rect('url(#sky)'), pool('efire', 110, 76, 64, '#ffaa3a', 0.7), ridge(R, 112, 4, 6, '#3a1208'),
    path('M-6 146V124Q100 108 206 124V146Z', '#1a0806'),
    g('filter="url(#rim)"', [path(shrine, SIL), k.svg, solid(taper([[k.b.hands.R[0], k.b.hands.R[1] - 14, 1.6], [k.b.hands.R[0] + 2, 120, 1.4]]))]),
    path(flames(R, 12, 94, 126, 90, 18, 46, 6, 12), 'url(#fire)'), path(flames(R, 6, 102, 118, 90, 22, 54, 4, 8), 'url(#fire)'),
    `<circle cx="110" cy="70" r="8" fill="#fff6c4" opacity=".7" filter="url(#glow)"/>`,
    stroke('M100 116h20M104 113l2 -2 2 2 2 -2 2 2 2 -2 2 2', 0.7, '#ffb040'),
    specks(R, 40, 80, 10, 150, 100, '#ffd060', 0.3, 1.1, 0.9),
  ]);
}

/** R enchantment 4: a goblin war-drummer pounding a great drum as three helmeted warriors charge in a spaced line, each raising a blade wreathed in war-fervor flame, an army surging behind. */
export function er4() {
  const R = rng(92004);
  const gob = biped({ x: 26, ground: 126, h: 36, build: 0.85, stance: 1.0, armL: [-0.6, -0.8, -1.4, -1.2], armR: [1.0, 0.2, 2.0, 1.4] });
  const gu = gob.unit, [gx, gy] = gob.head;
  const ears = [-1, 1].map((s) => `M${r1(gx + s * gu * 0.6)} ${r1(gy)}L${r1(gx + s * gu * 2.0)} ${r1(gy - gu * 0.6)}L${r1(gx + s * gu * 0.7)} ${r1(gy + gu * 0.4)}Z`).join('');
  const drum = 'M40 126V106h22v20Z';
  const war = (x, h, arms) => biped({ x, ground: 128, h, build: 1.1, stance: 1.3, ...arms });
  const w1 = war(88, 54, { armL: [-0.6, 0.9, -1.0, 1.7], armR: [0.6, -1.0, 0.9, -2.3] });
  const w2 = war(134, 56, { armL: [0.7, 0.5, 1.2, 1.3], armR: [0.5, -1.1, 0.3, -2.4] });
  const w3 = war(176, 52, { armL: [0.7, 0.9, 1.0, 1.8], armR: [0.4, -1.0, 0.5, -2.3] });
  const sw = [[w1.hands.R, -55, 28], [w2.hands.R, -88, 28], [w3.hands.R, -115, 26]];
  const fire = ([x, y], a, L) => { const r = (a * Math.PI) / 180; const nx = Math.sin(r), ny = -Math.cos(r); return `<path d="M${r1(x)} ${r1(y)}l${r1(Math.cos(r) * L)} ${r1(Math.sin(r) * L)}" stroke="#ff8a2a" stroke-width="5" opacity=".45" filter="url(#glow)"/>` + Array.from({ length: 5 }, (_, i) => { const t = 0.35 + i * 0.14, side = i % 2 ? 1 : -1, px = x + Math.cos(r) * L * t + nx * side * 3.2, py = y + Math.sin(r) * L * t + ny * side * 3.2, s = between(R, 0.45, 0.7); return path(`M${r1(px - 2.4 * s)} ${r1(py + 2)}Q${r1(px - 4 * s)} ${r1(py - 3 * s)} ${r1(px + between(R, -1, 3))} ${r1(py - (8 + between(R, 0, 4)) * s)}Q${r1(px + 3 * s)} ${r1(py - 2)} ${r1(px + 2.4 * s)} ${r1(py + 2)}Z`, 'url(#fire)'); }).join(''); };
  const ws = [w1, w2, w3];
  return svg(defsR(), [
    rect('url(#sky)'), pool('back', 130, 80, 80, '#ff6a1a', 0.5), ridge(R, 104, 3, 6, '#4a160c'),
    troop(R, 70, 200, 108, 9, '#2a0c08'), path(flames(R, 10, 70, 200, 102, 4, 10, 2, 4), 'url(#fire)', 'opacity=".6"'),
    ground(126, '#1a0806'),
    ...ws.map((w, i) => pool(`wa${i}`, w.head[0], w.shoulderY + 6, 24, '#ff7a2a', 0.45)).join(''),
    g('filter="url(#rim)"', [...ws.map((w) => fig(w) + path(helmOf(w), SIL)), path(sw.map(([[x, y], a, L]) => blade(x, y, a, L, 3)).join(''), SIL), path(drum, SIL), fig(gob), path(ears, SIL), stroke(`M${r1(gob.hands.R[0])} ${r1(gob.hands.R[1])}l6 -4M${r1(gob.hands.L[0])} ${r1(gob.hands.L[1])}l-2 -6`, 1.4)]),
    ...sw.map(([p, a, L]) => fire(p, a, L)).join(''),
    `<ellipse cx="51" cy="106" rx="11" ry="2.4" fill="#e8c890" stroke="${SIL}" stroke-width=".6"/>`, stroke('M40 112l22 10M62 112l-22 10', 0.6, '#c88a4a'),
    stroke('M56 98q4 -4 8 0M54 94q6 -6 12 0', 0.7, '#ffd060', 'opacity=".8"'),
    specks(R, 30, 0, 10, 200, 120, '#ffc060', 0.3, 1, 0.8),
  ]);
}

/** R enchantment 5: a colossal burning sigil carved into a mountainside, molten light pouring from its lines as a tiny war host marches toward it. */
export function er5() {
  const R = rng(92005);
  const mtn = 'M-6 120L40 70L64 52L84 30L100 22L118 32L140 50L166 66L206 104V146H-6Z';
  return svg(defsR(), [
    rect('url(#sky)'), pool('back', 100, 50, 90, '#ff6a1a', 0.45),
    path(cloud(30, 30, 30) + cloud(170, 26, 34), '#3a120c', 'opacity=".7" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(mtn, SIL)]),
    pool('rune', 100, 66, 40, '#ff8a2a', 0.8),
    `<g filter="url(#glow)" opacity=".9">${glyph(100, 66, 26, '#ff6a1a', 10)}${stroke('M100 44L120 78H80Z M100 52v26M88 66h24', 2, '#ff6a1a')}</g>`,
    glyph(100, 66, 26, '#ffd070', 10), stroke('M100 44L120 78H80Z M100 52v26M88 66h24', 1, '#fff2b0'),
    path('M98 92q-4 10 -2 18q2 8 -2 18h8q-2 -10 0 -18q2 -8 -2 -18Z', 'url(#fire)', 'opacity=".9"'),
    path('M-6 128Q100 118 206 128V146H-6Z', '#1a0806'),
    troop(R, 14, 70, 130, 8, '#0b0a0c'), troop(R, 132, 190, 130, 8, '#0b0a0c'),
    path(flames(R, 6, 30, 60, 122, 3, 7, 1.4, 2.6) + flames(R, 6, 140, 180, 122, 3, 7, 1.4, 2.6), 'url(#fire)', 'opacity=".7"'),
    specks(R, 40, 0, 0, 200, 130, '#ffc060', 0.3, 1, 0.8),
  ]);
}

/** R enchantment 6: a great horned bull wreathed in an aura of living fire, a blazing brand-rune on its flank, charging across a scorched plain. */
export function er6() {
  const R = rng(92006);
  const bull = solid(smooth([[-34, 2], [-36, -14], [-26, -24], [-4, -28], [14, -32], [26, -26], [30, -12], [24, 4], [4, 8], [-22, 8]])
    + smooth([[22, -24], [34, -22], [44, -14], [50, -6], [48, 0], [40, 2], [30, -4], [22, -8]])
    + 'M30 -22C26 -32 30 -40 40 -42C34 -36 34 -30 36 -24Z' + 'M38 -20C40 -30 48 -34 56 -32C50 -28 46 -24 44 -18Z'
    + taper([[22, 2, 8], [32, 12, 5.4], [40, 14, 4], [44, 22, 3.4]]) + taper([[14, 4, 8], [12, 16, 5.4], [8, 26, 3.6]])
    + taper([[-28, 0, 10], [-38, 12, 6], [-46, 18, 4], [-52, 24, 3.4]]) + taper([[-20, 4, 10], [-16, 14, 6], [-20, 26, 3.6]])
    + taper([[-34, -10, 2.4], [-44, -6, 1.6], [-48, 4, 1]]));
  return svg(defsR(), [
    rect('url(#sky)'), ridge(R, 100, 4, 6, '#4a160c'), ridge(R, 110, 3, 7, '#2a0c08'), ground(122, '#1a0806'),
    pool('aura', 100, 82, 66, '#ff6a1a', 0.7),
    path(flames(R, 18, 58, 140, 70, 14, 34, 6, 10), 'url(#fire)', 'opacity=".9"'),
    `<g transform="translate(100 96) scale(1.2)">`, g('filter="url(#rim)"', [bull]),
    `<g filter="url(#glow)">${glyph(-14, -10, 9, '#ff6a1a', 6)}</g>`, glyph(-14, -10, 9, '#ffd070', 6), eye(42, -12, 1.4, '#ffd040'),
    path(flames(R, 6, 26, 54, -32, 4, 10, 2, 3), 'url(#fire)'),
    '</g>',
    path(cloud(30, 124, 24) + cloud(56, 128, 18), '#5a2a1a', 'opacity=".6" filter="url(#smoke)"'),
    path(flames(R, 10, 10, 60, 130, 4, 10, 2, 4), 'url(#fire)', 'opacity=".7"'),
    specks(R, 40, 0, 10, 200, 130, '#ffc060', 0.3, 1.1, 0.9),
  ]);
}

/** R enchantment 7: a volcano crowned by a vast ring of burning runes floating over its caldera, lava rivers carving the land and a small city glowing at its foot. */
export function er7() {
  const R = rng(92007);
  const volc = 'M-6 124L40 92L70 60L84 42H116L130 60L160 92L206 120V146H-6Z';
  return svg(defsR(), [
    rect('url(#sky)'), pool('erupt', 100, 36, 80, '#ff7a2a', 0.65),
    path(cloud(70, 22, 30) + cloud(130, 18, 34) + cloud(100, 8, 30), '#2a0c08', 'opacity=".8" filter="url(#smoke)"'),
    `<g filter="url(#glow)" opacity=".85"><ellipse cx="100" cy="36" rx="54" ry="13" fill="none" stroke="#ff6a1a" stroke-width="3"/></g>`,
    `<ellipse cx="100" cy="36" rx="54" ry="13" fill="none" stroke="#ffd070" stroke-width="1"/><ellipse cx="100" cy="36" rx="46" ry="10" fill="none" stroke="#ffb040" stroke-width=".5" stroke-dasharray="2 3"/>`,
    ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, x = 100 + Math.cos(a) * 50, y = 36 + Math.sin(a) * 11.5; return path(`M${r1(x - 2)} ${r1(y)}L${r1(x)} ${r1(y - 3)}L${r1(x + 2)} ${r1(y)}L${r1(x)} ${r1(y + 3)}Z`, '#fff2b0'); }).join(''),
    path(flames(R, 10, 86, 114, 44, 10, 26, 4, 8), 'url(#fire)'),
    g('filter="url(#rim)"', [path(volc, SIL)]),
    `<ellipse cx="100" cy="43" rx="15" ry="2" fill="#ffd070"/>`,
    ...[['M90 44Q84 70 70 84Q56 100 40 122', 2.4], ['M110 44Q118 68 134 86Q150 104 176 126', 2.4], ['M100 44Q98 74 104 96Q108 112 100 130', 1.8]].map(([d, w]) => stroke(d, w * 2.2, '#ff6a1a', 'opacity=".6" filter="url(#glow)"') + stroke(d, w, '#ffc040')).join(''),
    path('M54 132V124h6v-4h4v4h6v8ZM72 132V122l4 -6 4 6v10ZM124 132V124h8v-6h4v6h6v8Z', SIL, 'stroke="#ffc890" stroke-width=".4"'), path(flames(R, 6, 54, 140, 124, 3, 7, 1.4, 2.4), 'url(#fire)', 'opacity=".8"'),
    specks(R, 50, 0, 0, 200, 130, '#ffc060', 0.3, 1.1, 0.9),
  ]);
}

/** R enchantment 8+: a world-sized fire titan crowned in flame rises from a sea of fire, arms spread over a burning horizon, the whole sky ablaze and a tiny city and army beneath it. */
export function er8() {
  const R = rng(92008);
  const t = biped({ x: 100, ground: 168, h: 150, build: 1.35, stance: 1.0, armL: [1.6, -0.6, 3.0, -1.6], armR: [1.6, -0.6, 3.0, -1.6] });
  const [hx, hy] = t.head, u = t.unit;
  return svg(defsR(), [
    rect('url(#sky)'), pool('skyglow', 100, 50, 110, '#ffb040', 0.55), rays(hx, hy, 18, 130, 36, '#ffd070', 0.8, 0.35),
    path(cloud(30, 40, 40) + cloud(170, 40, 40), '#4a120a', 'opacity=".6" filter="url(#smoke)"'),
    path(flames(R, 14, hx - u * 1.6, hx + u * 1.6, hy - u * 0.4, 10, 26, 4, 8), 'url(#fire)'),
    path(flames(R, 30, 20, 180, 96, 10, 40, 8, 16), 'url(#fire)', 'opacity=".7"'),
    g('filter="url(#rim)"', [fig(t)]),
    ...[t.hands.L, t.hands.R].map(([x, y]) => fireball(x, y - 4, 7)).join(''),
    eye(hx - u * 0.25, hy, 2, '#fff2b0'), eye(hx + u * 0.25, hy, 2, '#fff2b0', -1),
    stroke(`M${r1(hx)} ${r1(t.shoulderY + u * 0.8)}v${r1(u * 1.6)}M${r1(hx - u * 0.9)} ${r1(t.shoulderY + u * 1.1)}l${r1(u * 0.9)} ${r1(u * 0.6)}l${r1(u * 0.9)} -${r1(u * 0.6)}`, 1.6, '#ffb040', 'opacity=".9"'),
    path('M-6 112Q100 100 206 112V146H-6Z', '#2a0806'),
    path(flames(R, 34, -4, 204, 114, 6, 20, 4, 8), 'url(#fire)'),
    path('M-6 128Q100 122 206 128V146H-6Z', '#140504'),
    path('M10 128V120h6v-6h3v6h6v8ZM28 128V118l4 -7 4 7v10ZM40 128V122h10v6ZM156 128V120h8v-5h4v5h6v8ZM178 128V116l3 -6 3 6v12Z', SIL, 'stroke="#ffc890" stroke-width=".4"'),
    troop(R, 70, 140, 132, 6, '#0b0a0c'),
    specks(R, 60, 0, 0, 200, 130, '#ffd060', 0.3, 1.2, 0.9),
  ]);
}
