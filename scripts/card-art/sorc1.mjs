// Sorceries, part 1: white, blue and black, one scene per cost (0-8). Sorceries are slow rituals and sweeping events.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, oak, specks, smooth, rimFilter, rng, between, r1, shadow, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const defsW = () => [lin('sky', [[0, '#1a2a5a'], [0.55, '#7a7a9a'], [1, '#f0d8a0']]), rimFilter('rim', '#fff8e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), lin('holy', [[0, '#ffffff'], [1, '#ffe8a0', 0]], 0, 1)];
const defsU = () => [lin('sky', [[0, '#06102a'], [0.55, '#1e4a7a'], [1, '#6aa8c8']]), rimFilter('rim', '#c8e8ff', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsB = () => [lin('sky', [[0, '#040208'], [0.55, '#24102a'], [1, '#4a2a3a']]), rimFilter('rim', '#d8b0ff', 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const candle = (x, y, h, col = '#ffd060') => path(`M${x - 2} ${y}v${-h}h4v${h}Z`, '#e8e0d0') + pool(`cd${x}${y}`, x, y - h - 3, 8, col, 0.8) + path(`M${x} ${y - h}c-2 -3 -1 -6 0 -8c1 2 2 5 0 8Z`, col);
const kneel = (x, ground, h) => { const b = biped({ x, ground: ground + h * 0.15, h, build: 1.1, stance: 0.4, armL: [0.3, 1.0, 0.6, 1.9], armR: [0.3, 1.0, 0.6, 1.9] }); const u = b.unit, hy = b.hipY + u * 0.1; const legs = taper([[x + u * 0.2, hy, u * 0.7], [x + u * 1.8, hy - u * 0.1, u * 0.55], [x + u * 1.9, ground - u * 0.3, u * 0.45]]) + taper([[x - u * 0.2, hy, u * 0.7], [x - u * 0.5, ground - u * 0.35, u * 0.55], [x - u * 2.3, ground - u * 0.25, u * 0.4]]); return { b, legs, clip: r1(b.hipY + u * 0.3) }; };
const zombie = (x, ground, h, lean = 10) => `<g transform="rotate(${lean} ${x} ${ground})">${fig(biped({ x, ground, h, build: 0.9, stance: 0.9, armL: [-1.2, 0.0, -2.2, 0.2], armR: [1.2, 0.0, 2.2, 0.2] }))}</g>`;

const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneeler = (x, gy, h, dir, arms, bow = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.1, stance: 0.4, ...arms }); const id = `k${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})"><g transform="rotate(${bow * dir} ${r1(b.head[0])} ${r1(b.hipY)})">${fig(b)}</g></g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const angelFig = (x, y, s) => { const b = biped({ x: 0, ground: 0, h: 40, build: 0.95, robe: 1, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.6, -1.0, 1.0, -2.2] }); return `<g transform="translate(${x} ${y}) scale(${s})">${solid(spreadWing(-4, b.shoulderY + 4, 26, 16, -1, 5) + spreadWing(4, b.shoulderY + 4, 26, 16, 1, 5), '#2a2a3a')}${fig(b)}${path(hoodOf(b, 1.0), SIL)}<path d="${blade(b.hands.R[0], b.hands.R[1], -80, 22, 2.4)}" fill="#fff8e0"/></g>`; };

/* ------------------------------------------------------------------ white */

/** W sorcery 0: a single white feather drifting down onto a stone altar in a shaft of light. */
export function sw0() {
  const R = rng(80000);
  return svg(defsW(), [
    rect('url(#sky)'), beam(100, -10, 100, 104, 10, 26, '#fff8e0', 0.5), ground(122, '#8a7a5a'),
    path('M70 122V104H130V122ZM64 104h72v-6H64Z', '#c8b898', `stroke="${SIL}" stroke-width=".8"`),
    `<g transform="translate(104 70) rotate(30)">${path('M0 -14Q6 -4 0 14Q-6 -4 0 -14Z', '#ffffff', 'filter="url(#glow)"')}${path('M0 -14Q6 -4 0 14Q-6 -4 0 -14Z', '#ffffff')}${stroke('M0 -14V16', 0.5, '#c8b898')}</g>`,
    sparkles(R, 10, 80, 40, 120, 100, '#ffffff', 2),
  ]);
}

/** W sorcery 1: a priest touching his staff to the shoulder of a squire kneeling on one knee, blessing him in a pool of light. */
export function sw1() {
  const R = rng(80001);
  const p = biped({ x: 66, ground: 126, h: 68, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.2, 2.0, 0.0] });
  const k = kneeler(134, 126, 58, -1, { armL: [0.3, 1.0, 0.6, 1.9], armR: [0.3, 1.0, 0.6, 1.9] }, 10);
  return svg(defsW(), [
    rect('url(#sky)'), pool('l', 120, 100, 40, '#fff8e0', 0.6), ground(126, '#8a7a5a'),
    g('filter="url(#rim)"', [fig(p), path(hoodOf(p), SIL), stroke(`M${r1(p.hands.R[0])} ${r1(p.hands.R[1])}L${r1(k.b.head[0] - 8)} ${r1(k.b.shoulderY + 2)}`, 1.6), k.svg]),
    pool('t', k.b.head[0] - 8, k.b.shoulderY + 2, 10, '#ffffff', 0.9),
    sparkles(R, 12, 90, 50, 160, 120, '#ffffff', 2),
  ]);
}

/** W sorcery 2: two soldiers planting a great white banner on a hilltop at dawn, its sun emblem shining. */
export function sw2() {
  const R = rng(80002);
  const a = biped({ x: 86, ground: 112, h: 52, build: 1.1, stance: 1.4, armL: [0.8, -0.6, 1.4, -1.4], armR: [0.8, -0.4, 1.6, -1.0] });
  const b = biped({ x: 112, ground: 114, h: 50, build: 1.1, stance: 1.4, armL: [-0.8, -0.6, -1.4, -1.4], armR: [-0.6, -0.6, -1.2, -1.2] });
  return svg(defsW(), [
    rect('url(#sky)'), circ(160, 100, 26, '#fff4c0', 'filter="url(#glow)"'), path('M-6 140Q60 100 100 108Q150 116 206 140Z', '#6a5a3a'),
    g('filter="url(#rim)"', [fig(a), path(helmOf(a), SIL), fig(b), path(helmOf(b), SIL), stroke('M100 112V30', 2)]),
    path('M100 32h40q-6 10 0 20h-40Z', '#fff8e0', 'filter="url(#glow)"'), path('M100 32h40q-6 10 0 20h-40Z', '#ffffff'), circ(118, 42, 4, '#e8b040'), rays(118, 42, 5.4, 8, 8, '#e8b040', 0.9, 1),
    sparkles(R, 12, 60, 10, 180, 100, '#ffffff', 2),
  ]);
}

/** W sorcery 3: a procession of hooded monks carrying lanterns across an arched stone bridge over a dusk river. */
export function sw3() {
  const R = rng(80003);
  const monks = [40, 64, 88, 112, 136, 160].map((x, i) => biped({ x, ground: 90, h: 30 - i * 0.6, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.8, 0.4, 1.4, 0.6] }));
  const bridge = 'M-6 90H206V98H-6ZM-6 98H206V120H-6ZM22 120V114a28 20 0 0 1 56 0V120ZM122 120V114a28 20 0 0 1 56 0V120Z';
  return svg(defsW(), [
    rect('url(#sky)'), ridge(R, 86, 4, 5, '#6a6a8a', 'opacity=".7"'), path('M-6 104H206V146H-6Z', '#2a3a5a'),
    path(bridge, '#5a5048', 'fill-rule="evenodd" stroke="#2a2420" stroke-width=".8"'), stroke('M-6 98H206', 1, '#3a3028'), stroke('M22 114a28 20 0 0 1 56 0M122 114a28 20 0 0 1 56 0', 1.2, '#7a7068'),
    path('M30 124q20 4 40 0M130 124q20 4 40 0', 'none', 'stroke="#ffd890" stroke-width=".8" opacity=".5"'),
    g('filter="url(#rim)"', monks.map((m) => fig(m) + path(hoodOf(m), SIL))),
    ...monks.map((m, i) => pool(`ln${i}`, m.hands.R[0] + 1, m.hands.R[1] + 4, 8, '#ffd890', 0.9) + path(`M${r1(m.hands.R[0] - 1.4)} ${r1(m.hands.R[1] + 2)}h3v4h-3Z`, '#ffd890')).join(''),
    sparkles(R, 8, 20, 10, 180, 60, '#ffffff', 1.6),
  ]);
}

/** W sorcery 4: three spirit soldiers of light rising from their graves, swords raised, to serve once more. */
export function sw4() {
  const R = rng(80004);
  const spirits = [56, 100, 144].map((x) => biped({ x, ground: 116, h: 52, build: 1.1, stance: 0.8, armL: [-0.4, 1.0, -0.6, 2.0], armR: [0.3, -1.1, 0.4, -2.4] }));
  return svg(defsW(), [
    rect('url(#sky)'), ground(118, '#3a3a4a'),
    ...[56, 100, 144].map((x) => path(`M${x - 10} 128V108a10 10 0 0 1 20 0V128Z`, '#5a5a6a', `stroke="${SIL}" stroke-width=".8"`) + stroke(`M${x - 4} 112h8M${x} 108v10`, 1, '#3a3a4a')).join(''),
    `<g opacity=".8" filter="url(#glow)">${spirits.map((s) => fig(s).replace(SIL, '#fff8e0')).join('')}</g>`,
    `<g opacity=".85">${spirits.map((s) => fig(s).replace(SIL, '#f0f4ff') + path(helmOf(s), '#f0f4ff') + path(blade(s.hands.R[0], s.hands.R[1], -86, 18, 2), '#ffffff')).join('')}</g>`,
    sparkles(R, 20, 30, 20, 170, 120, '#ffffff', 2),
  ]);
}

/** W sorcery 5: a ring of shining stone wall bursting up mid-rise out of heaved earth before a city, rubble flying and light pouring from the cracks at its base, a dark priestess calling it from the gate tower. */
export function sw5() {
  const R = rng(80005);
  const p = biped({ x: 100, ground: 70, h: 26, build: 0.95, robe: 1, armL: [-0.6, -1.0, -1.0, -2.2], armR: [0.6, -1.0, 1.0, -2.2] });
  const wallTop = (x) => 92 + Math.pow((x - 100) / 100, 2) * 14 + Math.sin(x / 9) * 3;
  let top = 'M0 132'; for (let x = 0; x <= 200; x += 10) top += `L${x} ${r1(wallTop(x))}`; top += 'L200 132Z';
  let blocks = ''; for (let x = 0; x < 200; x += 14) { const y0 = wallTop(x); for (let y = y0 + 7; y < 130; y += 7) blocks += `M${x} ${r1(y)}h14`; blocks += `M${x} ${r1(y0)}V130`; }
  const cityD = 'M20 96V66h10v-8h6v8h10V54l6 -8 6 8v42ZM124 96V60h12v-12l6 -6 6 6v12h10v36ZM156 96V70h8v-6h8v6h8V96Z';
  return svg(defsW(), [
    rect('url(#sky)'), path(cityD, '#4a4a5a'), path('M30 72h3v3h-3ZM132 66h3v3h-3ZM166 76h3v3h-3Z', '#ffd890'),
    pool('h', 100, 46, 26, '#fff8e0', 0.8), path('M88 100V70H112V100ZM86 70h28v-4H86Z', '#c8c0b0', `stroke="${SIL}" stroke-width="1"`),
    path(top, '#e8e0d0', `stroke="${SIL}" stroke-width="1"`), stroke(blocks, 0.6, '#a8a090'),
    ...Array.from({ length: 14 }, () => { const x = between(R, 4, 196), y = wallTop(x) - between(R, 4, 22); return path(`M${r1(x)} ${r1(y)}h5v4h-5Z`, '#d8d0c0', `transform="rotate(${r1(between(R, 0, 90))} ${r1(x)} ${r1(y)})" stroke="${SIL}" stroke-width=".4"`); }).join(''),
    ground(128, '#5a4a2a'), path('M-6 128L20 122L40 130L60 120L80 128L100 122L120 130L140 120L160 128L180 122L206 128V136H-6Z', '#7a6a44', `stroke="${SIL}" stroke-width=".8"`),
    path('M10 128l8 -4 8 4M50 126l6 -6 6 6M130 126l6 -6 6 6M170 128l8 -4 8 4', '#fff8e0', 'filter="url(#glow)"'), stroke('M0 130h200', 2, '#fff8e0', 'opacity=".6" filter="url(#glow)"'),
    path(cloud(30, 130, 14) + cloud(100, 132, 16) + cloud(170, 130, 14), '#c8b898', 'opacity=".55" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [fig(p), path(hoodOf(p), SIL)]),
    sparkles(R, 16, 10, 60, 190, 124, '#ffffff', 2),
  ]);
}

/** W sorcery 6: a cathedral's great rose window blazing with light over a row of soldiers kneeling with bowed heads. */
export function sw6() {
  const R = rng(80006);
  const petals = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M100 46L${r1(100 + Math.cos(a) * 18)} ${r1(46 + Math.sin(a) * 18)}`; }).join('');
  const kn = [24, 58, 142, 176].map((x) => kneeler(x, 128, 40, x < 100 ? 1 : -1, { armL: [0.3, 1.0, 0.6, 1.9], armR: [0.3, 1.0, 0.6, 1.9] }, 0));
  return svg(defsW(), [
    rect('url(#sky)'), path('M40 128V42L60 22V6L70 -4L80 6V22L100 12L120 22V6L130 -4L140 6V22L160 42V128Z', '#3a3a4a'),
    `<circle cx="100" cy="46" r="22" fill="#fff8e0" filter="url(#glow)"/><circle cx="100" cy="46" r="20" fill="#ffe8a0"/>`, stroke(petals + 'M100 46m-20 0a20 20 0 1 0 40 0a20 20 0 1 0 -40 0', 1.2, '#3a3a4a'),
    path('M88 128V96a12 12 0 0 1 24 0V128Z', '#ffe8a0', 'opacity=".8"'), beam(100, 52, 100, 128, 16, 90, '#fff8e0', 0.3), ground(128, '#4a4030'),
    g('filter="url(#rim)"', kn.map((k) => k.svg + path(helmOf(k.b), SIL))),
    sparkles(R, 20, 40, 30, 160, 126, '#ffffff', 2),
  ]);
}

/** W sorcery 7: robed sword-bearing angels descending on pillars of light from parted clouds, sweeping a battlefield clean. */
export function sw7() {
  const R = rng(80007);
  return svg(defsW(), [
    rect('url(#sky)'), path(cloud(30, 10, 50) + cloud(170, 10, 50), '#3a3a5a'), pool('gap', 100, 0, 60, '#ffffff', 0.9),
    ...[[50, 1], [100, 1.3], [150, 1]].map(([x, s]) => beam(x, 10, x, 128, 6 * s, 26 * s, '#fff8e0', 0.5)).join(''),
    g('filter="url(#rim)"', [angelFig(50, 90, 1.0), angelFig(100, 76, 1.3), angelFig(150, 90, 1.0)]),
    ground(128, '#6a5a3a'), ...[[30, 124, -70], [80, 124, 80], [120, 124, -80], [170, 124, 70]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 14 }))}</g>`).join(''),
    sparkles(R, 30, 0, 20, 200, 126, '#ffffff', 2.2),
  ]);
}

/** W sorcery 8+: the sun sinking to the earth in a colossal white blaze, one dark, full-crowned tree left standing in silhouette on the bare plain. */
export function sw8() {
  const R = rng(80008);
  const tree = taper([[100, 124, 7], [100, 96, 5], [100, 76, 3]]) + taper([[100, 98, 3], [82, 84, 2], [72, 80, 1]]) + taper([[100, 92, 3], [118, 80, 2], [128, 78, 1]]) + taper([[100, 84, 2.4], [90, 70, 1.4]]) + taper([[100, 82, 2.4], [110, 68, 1.4]]);
  const crown = [[100, 70, 14], [84, 76, 11], [116, 74, 11], [92, 62, 10], [110, 62, 10]].map(([x, y, r]) => cloud(x, y, r)).join('');
  return svg(defsW(), [
    rect('url(#sky)'), circ(100, 110, 70, '#fff8e0', 'filter="url(#glow)"'), circ(100, 110, 50, '#ffffff'), rays(100, 110, 50, 140, 30, '#fff8e0', 1.2, 0.6),
    ground(120, '#c8b898'), path('M-6 120H206V128H-6Z', '#ffffff', 'opacity=".5"'),
    g('filter="url(#rim)"', [path(tree + crown, '#1a1820')]),
    ...[[30, 124, -80], [170, 124, 80]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})" opacity=".5">${fig(biped({ x, ground: y, h: 12 }))}</g>`).join(''),
    sparkles(R, 30, 0, 20, 200, 126, '#ffffff', 2.4),
  ]);
}

/* ------------------------------------------------------------------ blue */

/** U sorcery 0: an open spellbook on a lectern, glowing letter-runes lifting off its pages. */
export function su0() {
  const R = rng(81000);
  const runes = ['M-3 4V-4L3 -1L-3 1', 'M-3 4V-4M-3 -4L3 0L-3 4', 'M-3 -4L3 4M3 -4L-3 4M0 -4V4', 'M-3 4L0 -4L3 4M-2 1h4', 'M-3 -4h6L-3 4h6'];
  return svg(defsU(), [
    rect('url(#sky)'), ground(124, '#0e1a2a'),
    path('M96 124V96h8v28ZM80 96L120 96L116 90H84Z', '#3a2a1a', `stroke="${SIL}" stroke-width=".8"`),
    path('M80 90Q90 84 100 88Q110 84 120 90L118 92Q110 88 100 92Q90 88 82 92Z', '#e8e0d0', `stroke="${SIL}" stroke-width=".6"`), stroke('M86 88h8M86 90h6M106 88h8M106 90h6', 0.4, '#6a5a4a'),
    pool('b', 100, 84, 24, '#8ac8ff', 0.7),
    ...[[94, 74], [106, 64], [96, 52], [110, 42], [100, 30]].map(([x, y], i) => `<g transform="translate(${x} ${y}) scale(${1.2 - i * 0.1})">${stroke(runes[i], 3, '#8ac8ff', 'opacity=".5" filter="url(#glow)"')}${stroke(runes[i], 1.2, '#e8f4ff')}</g>`).join(''),
    specks(R, 30, 60, 20, 140, 100, '#c8e8ff', 0.3, 1),
  ]);
}

/** U sorcery 1: a scholar reading by candlelight as a glowing scroll unfurls into the air before him. */
export function su1() {
  const R = rng(81001);
  const s = biped({ x: 60, ground: 126, h: 62, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, 0.4, 1.8, 0.6] });
  return svg(defsU(), [
    rect('url(#sky)'), ground(126, '#0e1a2a'), path('M90 126V100h50v26Z', '#2a1a14', `stroke="${SIL}" stroke-width=".8"`), candle(130, 100, 10),
    g('filter="url(#rim)"', [fig(s), path(hoodOf(s), SIL)]),
    path('M84 92Q100 70 120 74Q140 78 150 56L156 62Q146 84 124 82Q104 80 90 98Z', '#e8f0ff', 'opacity=".85"'), stroke('M96 86q8 -6 16 -4M112 80q8 -2 14 -6M128 76q6 -4 10 -10', 0.8, '#4a7aa8'),
    pool('s', 124, 76, 30, '#8ac8ff', 0.5),
    specks(R, 20, 80, 40, 170, 110, '#c8e8ff', 0.3, 1),
  ]);
}

/** U sorcery 2: a wizard peering into a crystal ball, a distant ship visible in its glowing depths. */
export function su2() {
  const R = rng(81002);
  const w = biped({ x: 66, ground: 126, h: 66, build: 0.95, robe: 1, armL: [-0.2, 1.0, 0.4, 1.8], armR: [0.8, 0.8, 1.6, 1.2] });
  return svg(defsU(), [
    rect('url(#sky)'), ground(126, '#0e1a2a'), path('M110 126V110h30v16ZM106 110h38v-4h-38Z', '#2a1a14'),
    g('filter="url(#rim)"', [fig(w), path(hoodOf(w, 1.6), SIL)]),
    `<circle cx="125" cy="92" r="16" fill="#1a3a6a" stroke="#c8e8ff" stroke-width="1.4"/>`, pool('o', 125, 92, 22, '#8ac8ff', 0.6),
    `<g transform="translate(125 96) scale(.5)"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="#c8e8ff"/><path d="M0 0V-24" stroke="#c8e8ff" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="#c8e8ff"/></g>`,
    path('M115 98q10 -2 20 0', 'none', 'stroke="#c8e8ff" stroke-width=".6"'), path(sparkle(118, 84, 3), '#ffffff'),
    specks(R, 20, 0, 0, 200, 120, '#c8e8ff', 0.3, 1),
  ]);
}

/** U sorcery 3: an astronomer in a tower aiming a long telescope at the sky as a glowing star map draws itself above. */
export function su3() {
  const R = rng(81003);
  const a = biped({ x: 70, ground: 92, h: 40, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.8, -0.6, 1.6, -1.0] });
  const stars = [[120, 30], [140, 20], [160, 34], [150, 52], [130, 48], [176, 16]];
  return svg(defsU(), [
    rect('url(#sky)'), path('M40 140V92H100V140ZM36 92h68v-4H36Z', '#2a2a3a'), path('M60 92V80a10 10 0 0 1 20 0V92Z', '#1a1a2a'),
    g('filter="url(#rim)"', [fig(a), path(hoodOf(a), SIL), stroke(`M${r1(a.hands.R[0] - 6)} ${r1(a.hands.R[1] + 4)}L${r1(a.hands.R[0] + 24)} ${r1(a.hands.R[1] - 14)}`, 3)]),
    stroke(stars.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(''), 0.7, '#c8e8ff', 'opacity=".8"'), ...stars.map(([x, y]) => path(sparkle(x, y, 3), '#ffffff')).join(''),
    glyph(150, 36, 26, '#8ac8ff', 12),
    specks(R, 50, 0, 0, 200, 90, '#ffffff', 0.3, 1),
  ]);
}

/** U sorcery 4: a sea serpent of living water pouring out of a glowing ritual circle carved into a sea cliff, a mage calling it from above. */
export function su4() {
  const R = rng(81004);
  const m = biped({ x: 30, ground: 46, h: 36, build: 0.95, robe: 1, armL: [-0.6, -1.0, -1.0, -2.2], armR: [0.6, -1.0, 1.0, -2.2] });
  const serp = taper([[60, 86, 14], [84, 82, 12], [112, 66, 10], [134, 50, 8]]) + 'M128 40L148 34L164 38L170 44L160 48L168 54L150 54L134 52Z' + 'M146 34l-2 -8 6 6Z';
  return svg([...defsU(), lin('wat', [[0, '#e0f4ff', 0.95], [1, '#2a6aa8', 0.85]], 0, 1)], [
    rect('url(#sky)'), path('M-6 46H58L64 146H-6Z', '#1a2a3a'), path('M58 46L64 146', 'none', 'stroke="#2a3a4a" stroke-width="2"'), path('M64 110H206V146H64Z', '#0e2a4a'),
    `<ellipse cx="58" cy="86" rx="6" ry="18" fill="#06101e"/>`, `<ellipse cx="58" cy="86" rx="6" ry="18" fill="none" stroke="#8ac8ff" stroke-width="2" filter="url(#glow)"/>`, stroke('M54 72l4 4M54 100l4 -4M53 86h4', 0.8, '#e0f4ff'),
    g('filter="url(#rim)"', [fig(m), path(hoodOf(m), SIL)]),
    path(serp, 'url(#wat)'), stroke('M76 84q8 -6 14 -2M100 72q8 -6 12 -2M120 56q6 -4 10 -2', 0.8, '#ffffff'), eye(150, 40, 1.2, '#0e2a4a'), path('M152 52l2 3 2 -3M158 52l2 3 2 -3', 'none', 'stroke="#ffffff" stroke-width=".6"'),
    path('M64 100q20 10 30 10M64 110q10 6 20 6', 'none', 'stroke="#e0f4ff" stroke-width="1.2" opacity=".8"'),
    specks(R, 40, 70, 20, 200, 120, '#ffffff', 0.4, 1.2),
  ]);
}

/** U sorcery 5: a wizard on a cliff holding back the sea as a towering, wide curled wall of water across the scene, revealing ruins on the wet, weedy sea floor. */
export function su5() {
  const R = rng(81005);
  const w = biped({ x: 22, ground: 58, h: 36, build: 0.95, robe: 1, armL: [-1.2, -0.6, -2.0, -1.2], armR: [1.2, -0.6, 2.0, -1.2] });
  const ruins = 'M60 128V100h8v28ZM78 128V92h8v36ZM72 92h20v-4H72ZM104 128V106h8v22ZM96 128l6 -12h14l6 12Z';
  const wall = 'M120 146V36C120 10 156 -2 186 6C210 14 210 40 196 48C200 34 186 24 172 30C158 36 158 54 168 62C150 66 144 88 146 146Z';
  return svg([...defsU(), lin('wall', [[0, '#c8e8ff', 0.95], [1, '#1a4a8a', 0.92]], 1, 0)], [
    rect('url(#sky)'), path('M-6 58H44L50 146H-6Z', '#1a2a3a'),
    path('M44 128H206V146H44Z', '#3a4a3a'), path('M44 128q40 -4 100 0', 'none', 'stroke="#5a6a5a" stroke-width="1.4"'),
    path(ruins, '#4a5a5a', `stroke="${SIL}" stroke-width=".8"`), stroke('M54 128q2 -10 -2 -16M72 128q-2 -12 2 -18M92 128q2 -8 -2 -14M118 128q-2 -10 2 -14', 1.2, '#4a8a4a'),
    path('M146 146H206V40Q196 60 176 66Q156 72 146 146Z', '#1a4a8a'), path(wall, 'url(#wall)'), stroke('M120 36C120 10 156 -2 186 6C210 14 210 40 196 48C200 34 186 24 172 30', 1.8, '#ffffff'),
    stroke('M128 60v40M136 50v60M180 70v50M192 60v70', 0.8, '#ffffff', 'opacity=".4"'),
    ...[[160, 90], [176, 110], [190, 80], [168, 130]].map(([x, y]) => path(`M${x} ${y}q4 -3 8 0q-4 3 -8 0ZM${x} ${y}l-3 -2v4Z`, '#0e2a5a')).join(''),
    g('filter="url(#rim)"', [fig(w), path(hoodOf(w), SIL)]), pool('h', w.hands.R[0], w.hands.R[1], 10, '#8ac8ff', 0.9), beam(w.hands.R[0], w.hands.R[1], 124, 60, 1, 12, '#8ac8ff', 0.3),
    specks(R, 30, 120, 10, 200, 140, '#ffffff', 0.4, 1.2),
  ]);
}

/** U sorcery 6: a whirlwind of glowing pages and scrolls spiraling up around a library tower. */
export function su6() {
  const R = rng(81006);
  const page = (x, y, a) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)})"><path d="M-4 -3h8v6h-8Z" fill="#e8f0ff"/><path d="M-3 -1h6M-3 1h4" stroke="#4a7aa8" stroke-width=".4"/></g>`;
  return svg(defsU(), [
    rect('url(#sky)'), ground(128, '#0e1a2a'),
    path('M84 128V40L100 24L116 40V128Z', '#2a2a3a'), path('M92 60h4v8h-4ZM104 60h4v8h-4ZM92 84h4v8h-4ZM104 84h4v8h-4Z', '#ffd890'),
    vortex(100, 70, 60, '#8ac8ff', 6, 1),
    ...Array.from({ length: 30 }, (_, i) => { const t = i / 30, a = t * Math.PI * 6, r = 20 + t * 50; return page(100 + Math.cos(a) * r, 120 - t * 100 + Math.sin(a) * 6, a * 30); }).join(''),
    specks(R, 30, 20, 0, 180, 120, '#c8e8ff', 0.3, 1),
  ]);
}

/** U sorcery 7: a wizard on an ice floe freezing the whole sea into a white field, ships locked fast in the ice. */
export function su7() {
  const R = rng(81007);
  const w = biped({ x: 100, ground: 110, h: 50, build: 0.95, robe: 1, armL: [-1.2, -0.6, -2.0, -1.2], armR: [1.2, -0.6, 2.0, -1.2] });
  const ship = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>`;
  return svg(defsU(), [
    rect('url(#sky)'), ground(100, '#d8ecf8'),
    path(Array.from({ length: 12 }, (_, i) => `M${i * 18} 100l8 ${8 + (i % 3) * 6}l10 -4`).join(''), 'none', 'stroke="#8ab8d8" stroke-width=".8"'),
    ship(30, 104, 1, -6), ship(170, 102, 1.1, 8), ship(150, 120, 0.8, -12),
    g('filter="url(#rim)"', [fig(w), path(hoodOf(w), SIL)]), rays(100, 80, 10, 90, 20, '#ffffff', 0.8, 0.5),
    path(Array.from({ length: 16 }, (_, i) => { const x = 10 + i * 12, h = 6 + (i % 4) * 3; return `M${x} 104l2 -${h} 2 ${h}Z`; }).join(''), '#ffffff', 'opacity=".8"'),
    specks(R, 40, 0, 0, 200, 100, '#ffffff', 0.4, 1.2),
  ]);
}

/** U sorcery 8+: a colossal glowing hourglass in the sky, a bright stream of sand flowing upward into its top bulb, as glowing chunks of stone trailing light fly back up into the broken towers below. */
export function su8() {
  const R = rng(81008);
  const broken = 'M20 128V96l6 -6 4 4 4 -8V128ZM60 128V84h8l4 -6 4 8h6V128ZM110 128V90l6 -10 6 6 4 -4V128ZM150 128V100l8 -8 6 6V128Z';
  const glass = 'M70 6H130L104 34L130 62H70L96 34Z';
  return svg(defsU(), [
    rect('url(#sky)'), pool('hg', 100, 34, 56, '#8ac8ff', 0.55),
    path(glass, '#c8e8ff', 'opacity=".35"'), path(glass, 'none', 'stroke="#e8f4ff" stroke-width="1.6"'), path('M66 2h68v5h-68ZM66 61h68v5h-68Z', '#c8a060'), stroke('M68 7v54M132 7v54', 2, '#c8a060'),
    path('M73 9H127L106 28H94Z', '#ffe8a0', 'filter="url(#glow)"'), path('M73 9H127L106 28H94Z', '#f8e0a0'),
    stroke('M100 60C98 50 102 42 100 30', 3, '#ffe8a0', 'filter="url(#glow)"'), stroke('M100 60C98 50 102 42 100 30', 1, '#fffbe8'),
    ...Array.from({ length: 10 }, (_, i) => circ(100 + Math.sin(i * 1.3) * 3, 58 - i * 3, 0.9, '#ffffff')).join(''),
    ground(128, '#1a2a3a'), path(broken, '#3a4a5a', `stroke="${SIL}" stroke-width=".8"`),
    ...[[26, 74], [32, 62], [66, 62], [72, 50], [116, 64], [122, 54], [158, 78]].map(([x, y], i) => beam(x, y + 26, x, y + 4, 0.5, 3, '#8ac8ff', 0.5) + `<g transform="rotate(${i * 37} ${x} ${y})">${path(`M${x - 4} ${y}l3 -4 5 1 2 4 -3 4 -5 -1Z`, '#8a9aaa', `stroke="#e8f4ff" stroke-width=".6"`)}</g>` + pool(`st${i}`, x, y, 7, '#c8e8ff', 0.7)).join(''),
    specks(R, 40, 0, 0, 200, 120, '#c8e8ff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ black */

/** B sorcery 0: a candle burning with a solid black flame haloed in violet, set on top of a skull. */
export function sb0() {
  const R = rng(82000);
  const skull = 'M78 104a22 22 0 1 1 44 0v10l-6 6h-32l-6 -6Z';
  return svg(defsB(), [
    rect('url(#sky)'), ground(128, '#140a14'), path('M70 128V120h60v8Z', '#2a1a20'),
    path(skull, '#d8c8b0', `stroke="${SIL}" stroke-width="1"`), `<g fill="#140a14"><ellipse cx="91" cy="104" rx="5.4" ry="6.4"/><ellipse cx="109" cy="104" rx="5.4" ry="6.4"/><path d="M100 110l-3 5h6Z"/></g>`, stroke('M88 116v4M93 116v4M98 116v4M103 116v4M108 116v4M113 116v4', 1, '#140a14'), stroke('M80 106q4 4 8 4M120 106q-4 4 -8 4', 0.8, '#a89880'),
    path('M96 84V62h8v22Z', '#3a2a30'), path('M96 70q-2 4 -1 8M104 66q2 4 1 8', 'none', 'stroke="#4a3a40" stroke-width="1"'),
    `<ellipse cx="100" cy="46" rx="14" ry="20" fill="#a86aff" opacity=".55" filter="url(#glow)"/>`, path('M100 62c-8 -6 -8 -16 -2 -26c0 6 4 8 4 4c2 -6 6 -8 6 -14c6 10 6 26 -8 36Z', '#0a0410', 'stroke="#d8a8ff" stroke-width="1"'),
    specks(R, 20, 50, 10, 150, 110, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 1: a hooded figure whispering a curse to a crow perched on a gravestone. */
export function sb1() {
  const R = rng(82001);
  const h = biped({ x: 70, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.8, 0.4, 1.4, 0.8] });
  const crow = 'M118 92q4 -8 12 -8l4 2l4 -1l-3 3q2 6 -4 10l-10 2ZM124 96l-2 6M128 96l1 6';
  return svg(defsB(), [
    rect('url(#sky)'), moon(160, 26, 12, '#e8d0f0', 3), ground(126, '#140a14'),
    path('M112 126V104a12 12 0 0 1 24 0V126Z', '#3a2a3a', `stroke="${SIL}" stroke-width=".8"`),
    g('filter="url(#rim)"', [fig(h), path(hoodOf(h, 1.6), SIL), path(crow, SIL, `stroke="${SIL}" stroke-width=".8"`)]), eye(131, 88, 0.7, '#ff4a3a'),
    stroke(`M${r1(h.head[0] + 8)} ${r1(h.head[1] + 2)}q16 -6 30 0`, 0.8, '#c88aff', 'stroke-dasharray="2 2" opacity=".8"'),
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 2: a necromancer raising a skeletal hand out of a fresh grave with a violet glow. */
export function sb2() {
  const R = rng(82002);
  const n = biped({ x: 60, ground: 126, h: 66, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, 0.0, 2.0, -0.6] });
  const hand = 'M124 120L122 104M128 120L130 104M120 104l-4 -10M124 102l-1 -12M128 102l2 -12M131 104l4 -10M119 106l-6 -4';
  return svg(defsB(), [
    rect('url(#sky)'), ground(126, '#140a14'), path('M104 128Q126 112 148 128Z', '#2a1a20'),
    g('filter="url(#rim)"', [fig(n), path(hoodOf(n, 1.6), SIL)]),
    beam(n.hands.R[0], n.hands.R[1], 126, 104, 1, 8, '#a86aff', 0.5), pool('g', 126, 110, 22, '#a86aff', 0.7),
    stroke(hand, 2.2, '#e0d0b8'),
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 3: a plague doctor in a wide-brimmed hat and long, curved beaked mask, seen in profile, walking a village street as black fog spreads and villagers fall. */
export function sb3() {
  const R = rng(82003);
  const d = biped({ x: 92, ground: 126, h: 64, build: 1.0, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.6, 0.6, 1.0, 1.4] });
  const [hx, hy] = d.head, u = d.unit;
  const beak = `M${r1(hx + u * 0.3)} ${r1(hy - u * 0.3)}Q${r1(hx + u * 2.2)} ${r1(hy + u * 0.1)} ${r1(hx + u * 3.6)} ${r1(hy + u * 1.8)}Q${r1(hx + u * 1.8)} ${r1(hy + u * 1.2)} ${r1(hx + u * 0.3)} ${r1(hy + u * 0.8)}Z`;
  const hat = `M${r1(hx - u * 2.4)} ${r1(hy - u * 0.5)}Q${r1(hx)} ${r1(hy - u * 1.2)} ${r1(hx + u * 2.4)} ${r1(hy - u * 0.5)}Q${r1(hx)} ${r1(hy - u * 0.1)} ${r1(hx - u * 2.4)} ${r1(hy - u * 0.5)}ZM${r1(hx - u * 0.9)} ${r1(hy - u * 0.8)}q${r1(u * 0.9)} ${r1(-u * 1.4)} ${r1(u * 1.8)} 0Z`;
  return svg(defsB(), [
    rect('url(#sky)'), pool('back', 100, 70, 70, '#6a4a6a', 0.6), ground(126, '#140a14'), path('M6 126V96l12 -12 12 12v30ZM164 126V92l14 -14 14 14v34Z', '#2a1a20'), path('M14 104h6v6h-6ZM174 100h6v6h-6Z', '#ffd890', 'opacity=".6"'),
    path(cloud(40, 118, 26) + cloud(160, 116, 26) + cloud(100, 124, 30), '#1a0820', 'opacity=".85" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [fig(d), path(hoodOf(d, 1.0) + beak + hat, SIL), stroke(`M${r1(d.hands.R[0])} ${r1(d.hands.R[1] - 20)}V${r1(d.hands.R[1] + 26)}`, 1.4)]),
    `<circle cx="${r1(hx + u * 0.4)}" cy="${r1(hy + u * 0.1)}" r="${r1(u * 0.24)}" fill="#a8ff6a"/>`,
    ...[[40, 124, -80], [160, 124, 80]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})" filter="url(#rim)">${fig(biped({ x, ground: y, h: 22 }))}</g>`).join(''),
    specks(R, 30, 0, 60, 200, 126, '#a8ff6a', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 4: a ritual circle ringed by five candles, a clawed demon arm reaching up out of its glowing center. */
export function sb4() {
  const R = rng(82004);
  const arm = taper([[100, 120, 10], [102, 90, 8], [96, 70, 6]]) + [-1.5, -0.5, 0.5, 1.5].map((k) => taper([[96, 70, 3], [92 + k * 5, 58, 2], [94 + k * 6, 52, 1]])).join('');
  return svg(defsB(), [
    rect('url(#sky)'), ground(118, '#140a14'),
    `<ellipse cx="100" cy="122" rx="56" ry="12" fill="none" stroke="#c84a4a" stroke-width="1.4" filter="url(#glow)"/>`, `<ellipse cx="100" cy="122" rx="56" ry="12" fill="none" stroke="#ff8a6a" stroke-width=".6"/>`,
    path('M100 110L132 130L54 116H146L68 130Z', 'none', 'stroke="#ff8a6a" stroke-width=".6"'),
    ...[[44, 122], [156, 122], [100, 110], [70, 132], [130, 132]].map(([x, y]) => candle(x, y, 8, '#ff8a4a')).join(''),
    pool('p', 100, 120, 30, '#c84a4a', 0.7),
    g('filter="url(#rim)"', [path(arm, SIL)]),
    specks(R, 20, 40, 40, 160, 120, '#ffb090', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 5: a horde of ragged, hunched dead staggering out of a graveyard fog under a sickly moon. */
export function sb5() {
  const R = rng(82005);
  const dead = (x, gy, h, lean, flip) => { const b = biped({ x, ground: gy, h, build: 0.85, stance: 0.7, armL: [-0.6, 0.6, -1.0, 1.6], armR: [1.0, 0.2, 1.8, 0.8] }); return `<g transform="translate(${x} ${gy}) scale(${flip} 1) translate(${-x} ${-gy}) rotate(${lean} ${x} ${gy})">${fig(b)}${path(`M${r1(b.hands.R[0])} ${r1(b.hands.R[1])}l3 2M${r1(b.hands.R[0])} ${r1(b.hands.R[1])}l2 3`, 'none', `stroke="${SIL}" stroke-width="1"`)}${path(`M${r1(x - b.unit * 0.9)} ${r1(b.hipY)}l-2 6l3 -2l1 5l3 -6`, SIL)}</g>`; };
  return svg(defsB(), [
    rect('url(#sky)'), moon(160, 24, 12, '#c8e8a0', 3), ground(124, '#140a14'),
    path('M10 124V102a9 9 0 0 1 18 0V124ZM150 124V100a9 9 0 0 1 18 0V124ZM176 124V96h3v-6h4v6h3v28Z', '#3a2a3a', `stroke="${SIL}" stroke-width=".6"`), stroke('M14 108h10M19 104v8M154 106h10M159 102v8', 1, '#140a14'),
    g('filter="url(#rim)"', [dead(50, 126, 50, 18, 1), dead(96, 128, 56, 22, 1), dead(136, 126, 46, 16, -1), dead(74, 120, 34, 20, 1), dead(118, 118, 32, 24, -1), dead(32, 118, 30, 14, 1)]),
    path(cloud(40, 124, 30) + cloud(100, 128, 40) + cloud(170, 124, 30), '#3a2a40', 'opacity=".7" filter="url(#smoke)"'),
    specks(R, 20, 0, 0, 200, 120, '#c8e8a0', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 6: a vampire lord in a high-collared cape at a castle balcony railing, raising a goblet as a swarm of bats crosses the full moon. */
export function sb6() {
  const R = rng(82006);
  const v = biped({ x: 62, ground: 96, h: 54, build: 1.1, stance: 0.6, armL: [-0.6, 0.8, -1.0, 1.8], armR: [0.6, -0.8, 1.0, -1.8] });
  const u = v.unit, [hx] = v.head, sy = v.shoulderY;
  const cape = `M${r1(hx - u * 1.2)} ${r1(sy)}L${r1(hx - u * 2.6)} 96H${r1(hx + u * 2.2)}L${r1(hx + u * 1.2)} ${r1(sy)}Z`;
  const collar = `M${r1(hx - u * 1.2)} ${r1(sy + 1)}L${r1(hx - u * 1.6)} ${r1(sy - u * 1.6)}L${r1(hx - u * 0.5)} ${r1(sy - u * 0.4)}ZM${r1(hx + u * 1.2)} ${r1(sy + 1)}L${r1(hx + u * 1.6)} ${r1(sy - u * 1.6)}L${r1(hx + u * 0.5)} ${r1(sy - u * 0.4)}Z`;
  const bat = (x, y, s) => path(`M${x} ${y}q-${4 * s} -${3 * s} -${8 * s} 0q${2 * s} 0 ${3 * s} ${2 * s}q${2 * s} -${2 * s} ${5 * s} 0q${3 * s} -${2 * s} ${5 * s} 0q${1 * s} -${2 * s} ${3 * s} -${2 * s}q-${4 * s} -${3 * s} -${8 * s} 0Z`, SIL);
  return svg(defsB(), [
    rect('url(#sky)'), moon(140, 40, 24, '#f0d8e8', 4),
    path('M10 146V96H116V146Z', '#1a0e1a'), path('M30 124h10v14h-10ZM84 120h10v14h-10Z', '#c84a4a', 'opacity=".6"'),
    g('filter="url(#rim)"', [path(cape + collar, SIL), fig(v)]),
    path('M8 96h110v-3H8ZM8 84h110v-2H8Z' + Array.from({ length: 12 }, (_, i) => `M${12 + i * 9} 84v12h2v-12Z`).join(''), '#2a1a24', `stroke="${SIL}" stroke-width=".4"`),
    path(`M${r1(v.hands.R[0] - 3)} ${r1(v.hands.R[1] - 6)}h6l-1 5h-4Z`, '#c8a060'), circ(v.hands.R[0], v.hands.R[1] - 6, 2, '#c81a1a'),
    ...Array.from({ length: 16 }, () => bat(between(R, 100, 190), between(R, 14, 70), between(R, 0.6, 1.2))).join(''),
    specks(R, 20, 0, 0, 200, 120, '#f0d8e8', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 7: a demon lord rising from a throne of skulls as a crowd of hooded cultists bows before it. */
export function sb7() {
  const R = rng(82007);
  const d = biped({ x: 100, ground: 100, h: 60, build: 1.4, stance: 0.8, armL: [-0.8, -0.4, -1.6, -1.2], armR: [0.8, -0.4, 1.6, -1.2] });
  const wl = membraneWing(d.head[0] - 10, d.shoulderY + 4, 50, 30, -1), wr = membraneWing(d.head[0] + 10, d.shoulderY + 4, 50, 30, 1);
  return svg(defsB(), [
    rect('url(#sky)'), pool('f', 100, 80, 70, '#c84a4a', 0.5),
    path('M70 104V80h60v24ZM66 80h68v-6H66Z', '#2a1a20'), ...Array.from({ length: 12 }, (_, i) => path(skullD(72 + (i % 6) * 11, 86 + Math.floor(i / 6) * 10, 0.7), '#a89880')).join(''),
    g('filter="url(#rim)"', [path(wl.skin + wr.skin, SIL), fig(d), path(horns(d, 1.4), SIL)]),
    eye(d.head[0] - 3, d.head[1], 1.4, '#ff4a1a'), eye(d.head[0] + 3, d.head[1], 1.4, '#ff4a1a', -1),
    ground(126, '#140a14'), ...[20, 40, 160, 180, 60, 140].map((x) => { const c = biped({ x, ground: 126, h: 22, build: 0.95, robe: 1 }); return `<g transform="rotate(${x < 100 ? 20 : -20} ${x} 126)">${fig(c)}${path(hoodOf(c), SIL)}</g>`; }).join(''),
    specks(R, 30, 0, 0, 200, 120, '#ffb090', 0.3, 0.9, 0.6),
  ]);
}

/** B sorcery 8+: a black sun in eclipse over a dying world, every living thing beneath it falling to the ground. */
export function sb8() {
  const R = rng(82008);
  const droop = (x, h, d) => { const tx = x + d * h * 0.3, ty = 122 - h; return solid(taper([[x, 124, 5], [x + d * 2, 122 - h * 0.5, 3.4], [tx, ty, 2]]) + taper([[x + d * 2, 122 - h * 0.6, 2.4], [x + d * 12, 122 - h * 0.66, 1.8], [x + d * 16, 122 - h * 0.4, 1]]) + taper([[x - d * 1, 122 - h * 0.75, 2.4], [x - d * 10, 122 - h * 0.8, 1.6], [x - d * 13, 122 - h * 0.55, 0.8]]) + taper([[tx, ty, 2], [tx + d * 8, ty + 2, 1.4], [tx + d * 10, ty + 16, 0.8]]), SIL); };
  return svg(defsB(), [
    rect('url(#sky)'), `<circle cx="100" cy="50" r="34" fill="#c88aff" opacity=".5" filter="url(#glow)"/>`, circ(100, 50, 30, '#06020a'), `<circle cx="100" cy="50" r="31" fill="none" stroke="#e8c8ff" stroke-width="1.4"/>`,
    rays(100, 50, 34, 70, 24, '#c88aff', 0.8, 0.5),
    ground(120, '#2a1a30'), g('filter="url(#rim)"', [16, 52, 148, 184].map((x, i) => droop(x, 44 + (i % 2) * 8, x < 100 ? 1 : -1))),
    ...[[60, 122, -84], [96, 124, 86], [124, 122, -84]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})" filter="url(#rim)">${fig(biped({ x, ground: y, h: 22 }))}</g>`).join(''),
    path('M60 120q4 -6 8 -2l6 -1q-4 4 -10 4ZM150 122q4 -6 8 -2l6 -1q-4 4 -10 4Z', SIL),
    specks(R, 40, 0, 0, 200, 120, '#d8b0ff', 0.3, 0.9, 0.6),
  ]);
}
