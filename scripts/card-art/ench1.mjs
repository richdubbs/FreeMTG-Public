// Enchantments, part 1: mono-white and mono-blue lasting magic, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop, flame } from './spellkit.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsW = (stops, extra) => base(stops ?? [[0, '#1c2250'], [0.55, '#b0805a'], [1, '#ffe6a8']], '#fff0c0', extra);
const defsU = (stops, extra) => base(stops ?? [[0, '#06122e'], [0.55, '#1e5a8e'], [1, '#8ad0f0']], '#c4ecff', extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy, h, build: 0.95, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const seated = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy + h * 0.25, h, build: 0.95, robe: 1, ...arms }); const id = `st${x}${gy}`; const u = b.unit; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + 4)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}${path(cowl(b, dir), SIL)}</g>${path(taper([[x, b.hipY, u * 0.8], [x + dir * u * 1.8, b.hipY + u * 0.2, u * 0.6], [x + dir * u * 2, gy, u * 0.5]]), SIL)}` }; };
const knight = (x, gy, h, arms) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.9, ...arms }); return { b, svg: fig(b) + path(helmOf(b), SIL) }; };
const wolfP = (x, y, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${solid(smooth([[-28, 0], [-24, -9], [-8, -12], [6, -12], [16, -6], [12, 4], [-10, 6], [-24, 5]]) + taper([[10, -8, 9], [20, -14, 7]]) + 'M16 -20L24 -22L32 -18L38 -15L32 -11L38 -9L28 -7L18 -11Z' + 'M18 -20l1 -8 5 6ZM22 -21l3 -7 3 6Z' + taper([[10, 0, 6], [18, 4, 4.4], [26, 4, 3.4], [32, 6, 2.6]]) + taper([[6, 2, 6], [12, 10, 4.4], [12, 18, 3.4], [16, 20, 2.6]]) + taper([[-20, 2, 7], [-26, 10, 5], [-22, 18, 3.6], [-26, 20, 2.6]]) + taper([[-16, 4, 7], [-26, 8, 5], [-36, 8, 3.6], [-42, 10, 2.6]]) + smooth([[-24, -4], [-36, -12], [-50, -8], [-42, 0], [-28, 2]]), SIL)}</g>`;
/** A glowing ring (halo), soft glow plus a bright core. */
const halo = (x, y, rx, ry, c = '#ffe890', w = 1.4) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="${c}" stroke-width="${r1(w * 3)}" opacity=".55" filter="url(#glow)"/><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="#fffbe8" stroke-width="${r1(w)}"/>`;
/** A rune circle laid flat (squashed into an ellipse). */
const flatGlyph = (x, y, r, k, c, n = 10) => `<g transform="translate(${x} ${y}) scale(1 ${k})">${glyph(0, 0, r, c, n)}</g>`;
const glowGlyph = (x, y, r, c, n = 8) => `<g filter="url(#glow)" opacity=".7">${glyph(x, y, r, c, n)}</g>${glyph(x, y, r, c, n)}`;
const candle = (x, y, h) => path(`M${x - 1.6} ${y}v${-h}h3.2v${h}Z`, '#e8dcc0') + pool(`cd${x}`, x, y - h - 3, 10, '#ffc860', 0.7) + path(flame(x, y - h, 2.4, 6, 0.4), '#fff0a0');
/** A ghostly see-through copy of a figure. */
const ghost = (b, c, op = 0.35) => `<g fill="${c}" opacity="${op}">${b.far}${b.near}</g><g fill="none" stroke="${c}" stroke-width=".6" opacity=".8">${b.near}</g>`;
const book = (x, y, s, a, c = '#e8f4ff') => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0L-6 -2L-6 3L0 5L6 3L6 -2Z" fill="${c}" stroke="${SIL}" stroke-width=".5"/><path d="M0 0V5" stroke="${SIL}" stroke-width=".5"/></g>`;

/* ------------------------------------------------------------------ white */

/** W enchantment 1: a young acolyte kneeling in prayer in a candlelit chapel, a small golden halo shining above her bowed head and a soft aura of light around her. */
export function ew1() {
  const R = rng(91001);
  const k = kneelR(100, 120, 50, -1, { armL: [0.3, 1.2, -0.9, 0.9], armR: [0.3, 1.2, -0.9, 0.9] }, 1);
  const u = k.b.unit, [hx, hy] = k.b.head;
  return svg(defsW([[0, '#2a2038'], [0.6, '#5a4048'], [1, '#a07850']]), [
    rect('url(#sky)'), path('M76 100V40a24 24 0 0 1 48 0V100Z', '#ffe8b0', 'opacity=".85"'), stroke('M100 16V100M76 58h48', 2, '#5a4048'),
    beam(100, 30, 100, 120, 14, 34, '#fff4d0', 0.25), ground(120, '#3a2c30'),
    pool('aura', hx, hy + u * 2.4, u * 6, '#ffe8a0', 0.75),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, -1), SIL)]),
    halo(hx, hy - u * 1.35, u * 1.1, u * 0.34),
    candle(62, 120, 12), candle(140, 120, 9), candle(150, 120, 14),
    sparkles(R, 8, 70, 30, 130, 100, '#fff4c0', 1.6), specks(R, 16, 60, 20, 140, 110, '#ffe8a0', 0.3, 0.8, 0.7),
  ]);
}

/** W enchantment 2: a humble cottage at night guarded by a glowing white ward-sigil above its door, a soft dome of light keeping the red eyes of lurking beasts out in the dark woods. */
export function ew2() {
  const R = rng(91002);
  const house = 'M60 120V88h60v32ZM52 90L90 60L128 90ZM108 76V62h7v20Z';
  return svg(defsW([[0, '#080c22'], [0.6, '#1c2a50'], [1, '#4a4a6a']]), [
    rect('url(#sky)'), moon(162, 24, 8, '#fff4d8', 2), specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.3, 0.8, 0.7),
    ridge(R, 104, 4, 5, '#141a34'), ...[8, 22, 36, 166, 180, 194].map((x, i) => pine(x, 124, 34 + (i % 3) * 8, '#0c1024')),
    ground(118, '#1a1e30'), pool('ward', 90, 98, 62, '#fff0c0', 0.45), dome(90, 120, 60, 58, '#fff4c8'),
    g('filter="url(#rim)"', [path(house, SIL)]),
    path('M84 120V104h12v16ZM68 98h9v8h-9ZM103 98h9v8h-9Z', '#ffc860'), pool('door', 90, 112, 16, '#ffc860', 0.5),
    glowGlyph(90, 77, 7.5, '#fffbe0', 6),
    ...[[14, 104], [28, 112], [174, 106], [188, 114]].map(([x, y]) => circ(x, y, 0.9, '#ff3a2a') + circ(x + 3.4, y, 0.9, '#ff3a2a') + circ(x + 1.7, y, 4, '#ff3a2a', 'opacity=".15"')).join(''),
    sparkles(R, 8, 40, 50, 140, 110, '#fff4c0', 1.6),
  ]);
}

/** W enchantment 3: a knight raising his sword to the sky, wrapped in a golden aura with great wings of light unfolding from his shoulders and a halo over his helm. */
export function ew3() {
  const R = rng(91003);
  const k = knight(100, 124, 62, { armR: [0.4, -1.2, 0.5, -2.6], armL: [0.7, 0.9, 1.1, 1.6] });
  const u = k.b.unit, [hx, hy] = k.b.head, sy = k.b.shoulderY, [sx, sy2] = k.b.hands.L;
  const wings = spreadWing(hx - u * 0.6, sy + 2, 62, 30, -1, 7) + spreadWing(hx + u * 0.6, sy + 2, 62, 30, 1, 7);
  return svg(defsW(), [
    rect('url(#sky)'), ridge(R, 104, 4, 5, '#8a6a5a'), ridge(R, 114, 3, 6, '#5a4a40'), ground(122, '#3a3028'),
    rays(hx, sy, 20, 120, 26, '#fff4c8', 1, 0.35), pool('aura', hx, sy + 10, 60, '#fff0b0', 0.8),
    path(wings, '#ffe8a0', 'opacity=".5" filter="url(#glow)"'), path(wings, '#fff4d0', 'opacity=".75"'),
    g('filter="url(#rim)"', [k.svg, path(blade(k.b.hands.R[0], k.b.hands.R[1] + 2, -90, u * 3.6, u * 0.4), SIL), path(`M${r1(sx - 7)} ${r1(sy2 - 9)}h14v11q0 9 -7 13q-7 -4 -7 -13Z`, SIL)]),
    path(`M${r1(sx - 7)} ${r1(sy2 - 9)}h14v11q0 9 -7 13q-7 -4 -7 -13Z`, 'none', 'stroke="#ffe890" stroke-width=".8"'), stroke(`M${r1(sx)} ${r1(sy2 - 6)}v15M${r1(sx - 5)} ${r1(sy2 - 1)}h10`, 1.4, '#ffe890'),
    halo(hx, hy - u * 1.4, u * 1.2, u * 0.36),
    zap(`M${r1(k.b.hands.R[0])} ${r1(k.b.hands.R[1] - u * 3.6)}V-4`, 1.2, '#ffe8a0', '#fffbe8'),
    sparkles(R, 14, 30, 10, 170, 110, '#fff8d8', 2),
  ]);
}

/** W enchantment 4: a knight and a robed priest clasping hands over a stone altar to seal an oath, a ribbon of golden light binding their hands beneath a beam from heaven. */
export function ew4() {
  const R = rng(91004);
  const L = knight(68, 120, 58, { armR: [1.4, 0.5, 2.9, -0.2], armL: [0.3, 1.3, 0.4, 2.6] });
  const P = robed(132, 120, 58, { armL: [1.4, 0.5, 2.9, -0.2], armR: [0.3, 1.3, 0.5, 2.6] }, -1);
  const [cx, cy] = [(L.b.hands.R[0] + P.b.hands.L[0]) / 2, (L.b.hands.R[1] + P.b.hands.L[1]) / 2];
  return svg(defsW([[0, '#24203e'], [0.55, '#8a6a6a'], [1, '#f0d8a0']]), [
    rect('url(#sky)'), path('M14 120V40h16v80ZM170 120V40h16v80Z', '#5a4a52'), path('M10 40h24v-6H10ZM166 40h24v-6h-24Z', '#6a5a60'),
    beam(cx, -10, cx, cy, 6, 18, '#fff4d0', 0.4), ground(120, '#3a3036'),
    pool('oath', cx, cy, 34, '#ffe8a0', 0.85),
    path('M86 120V96h28v24ZM82 96h36v-4H82Z', '#7a6a6a', `stroke="${SIL}" stroke-width="1"`), glowGlyph(100, 108, 7, '#ffe890', 6),
    g('filter="url(#rim)"', [L.svg, P.svg]),
    `<g transform="rotate(-20 ${r1(cx)} ${r1(cy)})">${halo(cx, cy, 9, 3.2, '#ffe070', 1)}</g>`, `<g transform="rotate(25 ${r1(cx)} ${r1(cy)})">${halo(cx, cy, 11, 3.6, '#ffe070', 1)}</g>`,
    circ(cx, cy, 2.4, '#fffbe8', 'filter="url(#glow)"'),
    sparkles(R, 14, 70, 20, 130, 100, '#fff4c0', 1.8),
  ]);
}

/** W enchantment 5: a hilltop abbey sheltered inside a great golden dome of warding light while a violet storm and clawing shadow-wraiths batter helplessly at its edges. */
export function ew5() {
  const R = rng(91005);
  const abbey = 'M74 86V66h12V56l6 -14 6 14v10h20v20ZM118 86V70h12l-6 -8 -6 8ZM60 86V74h14v12Z';
  return svg(defsW([[0, '#0c0818'], [0.5, '#2a1c40'], [1, '#5a4060']]), [
    rect('url(#sky)'), path(cloud(20, 20, 40) + cloud(180, 26, 44) + cloud(100, 4, 36), '#3a2a50', 'opacity=".9"'),
    pool('in', 96, 80, 70, '#ffe8a0', 0.7), dome(96, 120, 78, 84, '#fff0b8'),
    zap(bolt(10, -4, 30, 60, 5), 1.2, '#c8a8ff', '#f4eaff'), zap(bolt(190, -4, 168, 52, 9), 1.2, '#c8a8ff', '#f4eaff'),
    g('opacity=".85"', [path(tendrils(8, 128, 3, 54, 41, 7), '#3a1e5a'), path(tendrils(192, 128, 3, 54, 43, 7), '#3a1e5a')]),
    ...[[14, 88], [186, 84], [22, 100]].map(([x, y]) => circ(x, y, 0.9, '#d8a8ff') + circ(x + 3, y, 0.9, '#d8a8ff')).join(''),
    g('filter="url(#rim)"', [path('M-6 128Q50 92 96 86Q146 92 206 128V146H-6Z', SIL), path(abbey, SIL)]),
    path('M90 70h4v7h-4ZM78 74h4v6h-4ZM104 74h4v6h-4Z', '#ffc860'), halo(92, 40, 4, 1.4),
    sparkles(R, 12, 40, 30, 150, 110, '#fff4c0', 1.8),
  ]);
}

/** W enchantment 6: a vast rune circle blazing in the stone of a fortress courtyard, pillars of light rising from it around ranks of soldiers as a paladin lifts the holy banner at its center. */
export function ew6() {
  const R = rng(91006);
  const p = knight(100, 122, 50, { armR: [0.5, -0.9, 0.7, -2.2], armL: [0.4, 1.1, -0.2, 1.9] });
  const [px, py] = p.b.hands.R;
  const spear = (x, h, k) => { const b = biped({ x, ground: 121, h, build: 1.15, stance: 0.5, armL: [0.4, 1.2, 0.3, 2.3], armR: [0.5, 0.9, 0.5 + k * 0.1, 1.5] }); const [sx, sy] = b.hands.R, u = b.unit; return fig(b) + path(helmOf(b), SIL) + stroke(`M${r1(sx)} ${r1(sy + u * 2.2)}V${r1(sy - u * 5.4)}`, 0.9) + path(`M${r1(sx - 1.1)} ${r1(sy - u * 5.3)}L${r1(sx)} ${r1(sy - u * 6.6)}L${r1(sx + 1.1)} ${r1(sy - u * 5.3)}Z`, SIL); };
  const ranks = [[26, 18, 0], [40, 19, 1], [54, 18, 2], [68, 19, 1], [132, 19, 0], [146, 18, 2], [160, 19, 1], [174, 18, 0]].map(([x, h, k]) => spear(x, h, k)).join('');
  return svg(defsW([[0, '#2a2a5a'], [0.55, '#d09860'], [1, '#ffe8b0']]), [
    rect('url(#sky)'), path('M-6 96V50h14v-6h8v6h12v-6h8v6h12V96ZM146 96V50h12v-6h8v6h12v-6h8v6h20V96Z', '#7a6658'), path('M54 96V64h92v32Z', '#8a7666'),
    path('M90 96V76a10 10 0 0 1 20 0V96Z', '#3a2e2a'), ground(96, '#5a4a40'),
    pool('rune', 100, 118, 90, '#ffe8a0', 0.85),
    `<ellipse cx="100" cy="118" rx="88" ry="19" fill="#fff4c8" fill-opacity=".25" stroke="#ffe070" stroke-width="7" opacity=".7" filter="url(#glow)"/>`,
    `<g filter="url(#glow)">${flatGlyph(100, 118, 88, 0.22, '#ffe070', 14)}</g>`, flatGlyph(100, 118, 88, 0.22, '#ffffff', 14),
    `<ellipse cx="100" cy="118" rx="88" ry="19.4" fill="none" stroke="#ffffff" stroke-width="1.6"/><ellipse cx="100" cy="118" rx="58" ry="12.8" fill="none" stroke="#fff4c8" stroke-width="1.2"/>`,
    ...[20, 50, 150, 180, 100].map((x, i) => beam(x, 118 - (i < 4 ? 8 : 0), x, -6, 3, 6, '#fff8d8', 0.32)),
    g('filter="url(#rim)"', [ranks, p.svg, stroke(`M${r1(px)} ${r1(py + 26)}V${r1(py - 20)}`, 1.6), path(`M${r1(px)} ${r1(py - 20)}h22l-5 7l5 7h-22Z`, SIL)]),
    path(`M${r1(px + 3)} ${r1(py - 16)}h12l-3 3l3 3h-12Z`, '#ffe8a0', 'opacity=".9"'),
    sparkles(R, 16, 10, 10, 190, 110, '#fff8d8', 2),
  ]);
}

/** W enchantment 7: a colossal winged angel statue with a blazing halo standing guard over a walled city, its stone sword planted before it and holy light pouring across the land. */
export function ew7() {
  const R = rng(91007);
  const s = biped({ x: 100, ground: 112, h: 92, build: 1.0, robe: 1, armL: [-0.2, 1.3, -0.9, 2.5], armR: [-0.2, 1.3, -0.9, 2.5] });
  const u = s.unit, [hx, hy] = s.head, sy = s.shoulderY;
  const wings = spreadWing(hx - u * 0.6, sy + 4, 72, 34, -1, 8) + spreadWing(hx + u * 0.6, sy + 4, 72, 34, 1, 8);
  return svg(defsW([[0, '#1a2a60'], [0.5, '#d08a5a'], [1, '#ffe6a0']]), [
    rect('url(#sky)'), rays(hx, hy, 14, 160, 36, '#fff4c8', 1.2, 0.4), pool('h', hx, hy, 50, '#fff0b0', 0.85),
    halo(hx, hy, u * 1.6, u * 1.6, '#ffe070', 2),
    ridge(R, 118, 3, 5, '#a07858'),
    g('filter="url(#rim)"', [path(wings, SIL), fig(s), path(`M${r1(hx - u * 0.7)} ${r1(hy + u * 0.7)}Q${r1(hx - u)} ${r1(hy - u * 0.9)} ${r1(hx)} ${r1(hy - u * 1.0)}Q${r1(hx + u)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.7)} ${r1(hy + u * 0.7)}Z`, SIL), path('M70 124V112h60v12Z', SIL)]),
    path(blade(100, s.hands.L[1] - 2, 90, u * 3.2, u * 0.55), '#4a3a44', 'stroke="#ffe8a0" stroke-width=".8"'), stroke(`M${r1(100 - u * 1.1)} ${r1(s.hands.L[1] - 1)}h${r1(u * 2.2)}`, u * 0.32, '#4a3a44'), stroke(`M${r1(100 - u * 1.1)} ${r1(s.hands.L[1] - 1)}h${r1(u * 2.2)}`, 0.6, '#ffe8a0'), circ(100, s.hands.L[1] - 4, u * 0.3, '#ffe8a0'),
    path('M-6 146V128h8v-6h6v6h10v-10l5 -6 5 6v10h12v-4h8v4h14v-8h6v8h10v-6h10v6H104v-4h8v4h16v-10l5 -6 5 6v10h14v-6h8v6h12v-4h8v4h14v-6h8v24Z', '#2a1e26'),
    path('M10 128h2v2h-2ZM36 126h2v2h-2ZM120 128h2v2h-2ZM164 126h2v2h-2Z', '#ffc860'),
    troop(R, 60, 140, 136, 5, '#1a1218'),
    sparkles(R, 14, 10, 10, 190, 100, '#fff8d8', 2),
  ]);
}

/** W enchantment 8: an immense crown of rune rings blazing across the whole sky, pillars of holy light falling on every town and mountain to the horizon while a knight kneels in awe on a cliff. */
export function ew8() {
  const R = rng(91008);
  const k = kneelR(30, 116, 34, 1, { armL: [-0.3, 1.0, -0.8, 1.4], armR: [0.2, 1.0, 0.1, 2.0] });
  const towns = [[74, 104], [112, 100], [150, 106], [186, 102], [96, 116]];
  return svg(defsW([[0, '#0c1440'], [0.45, '#6a5a8a'], [0.75, '#f0b070'], [1, '#ffe8b0']]), [
    rect('url(#sky)'), pool('c', 110, 22, 110, '#fff0c0', 0.6),
    flatGlyph(110, 22, 96, 0.36, '#fff4c8', 18), flatGlyph(110, 22, 66, 0.36, '#ffe890', 12), flatGlyph(110, 22, 36, 0.36, '#ffffff', 8),
    `<g filter="url(#glow)" opacity=".6">${flatGlyph(110, 22, 96, 0.36, '#ffe890', 18)}</g>`, circ(110, 22, 9, '#fffbe8', 'filter="url(#glow)"'), circ(110, 22, 5, '#ffffff'),
    ridge(R, 96, 5, 5, '#8a6a7a'), ridge(R, 106, 4, 6, '#5a4a5a'),
    ...towns.map(([x, y]) => beam(110 + (x - 110) * 0.2, 30, x, y, 1.5, 8, '#fff8d8', 0.45)),
    ...towns.map(([x, y]) => path(`M${x - 6} ${y}v-4h3v-3h3v3h2v-6l2 -3 2 3v10Z`, '#2a1e2a') + pool(`t${x}`, x, y - 2, 10, '#fff0c0', 0.6)),
    ridge(R, 116, 3, 6, '#3a2e3a'),
    g('filter="url(#rim)"', [path('M-6 146V118Q20 112 46 116Q56 124 60 146Z', SIL), k.svg, path(helmOf(k.b), SIL), path(blade(k.b.hands.R[0], k.b.hands.R[1] - 3, 90, 12, 1.6), SIL)]),
    sparkles(R, 22, 10, 0, 200, 90, '#fff8d8', 2.2), specks(R, 30, 0, 0, 200, 110, '#fff4c8', 0.3, 0.9, 0.7),
  ]);
}

/* ------------------------------------------------------------------ blue */

/** U enchantment 1: a hooded seer touching her temple, a small ring of glowing blue runes circling her head and a bright mind-light shining on her brow. */
export function eu1() {
  const R = rng(92001);
  const s = robed(100, 126, 66, { armR: [1.0, 0.3, 0.35, -0.9], armL: [0.5, 1.2, 1.0, 2.2] }, 1);
  const u = s.b.unit, [hx, hy] = s.b.head, [lx, ly] = s.b.hands.L;
  const runes = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, x = hx + Math.cos(a) * u * 1.9, y = hy - u * 0.3 + Math.sin(a) * u * 0.5; return path(sparkle(x, y, 1.6), '#e8f8ff'); }).join('');
  return svg(defsU([[0, '#050a24'], [0.6, '#123a6a'], [1, '#3a7aa8']]), [
    rect('url(#sky)'), path('M140 96V30a20 20 0 0 1 40 0V96Z', '#5aa0d8', 'opacity=".55"'), moon(160, 32, 6, '#e8f4ff', 2), stroke('M160 10V96M140 52h40', 1.4, '#123a6a'),
    ground(126, '#0c1a34'), pool('m', hx, hy, u * 5, '#6ac8ff', 0.6),
    `<ellipse cx="${r1(hx)}" cy="${r1(hy - u * 0.3)}" rx="${r1(u * 1.9)}" ry="${r1(u * 0.5)}" fill="none" stroke="#6ac8ff" stroke-width="1" opacity=".6"/>`,
    g('filter="url(#rim)"', [s.svg]),
    `<path d="M${r1(hx - u * 1.9)} ${r1(hy - u * 0.3)}A${r1(u * 1.9)} ${r1(u * 0.5)} 0 0 0 ${r1(hx + u * 1.9)} ${r1(hy - u * 0.3)}" fill="none" stroke="#bfeaff" stroke-width="1.2"/>`, runes,
    circ(hx, hy - u * 0.15, 1.2, '#ffffff'), circ(hx, hy - u * 0.15, 3.4, '#8ad8ff', 'opacity=".5" filter="url(#glow)"'),
    circ(lx, ly + 3, 2, '#bfeaff'), pool('o', lx, ly + 3, 7, '#6ac8ff', 0.7),
    specks(R, 20, 40, 10, 160, 120, '#bfeaff', 0.3, 0.8, 0.7),
  ]);
}

/** U enchantment 2: a scholar seated in a tower library reaching up to a glowing open book that floats in the air, its pages slipping free and fluttering about like birds. */
export function eu2() {
  const R = rng(92002);
  const s = seated(70, 124, 60, { armR: [1.1, -0.4, 2.3, -1.0], armL: [0.3, 1.1, -0.4, 1.8] }, 1);
  const bx = 132, by = 62;
  const pages = Array.from({ length: 9 }, () => { const x = between(R, 110, 190), y = between(R, 14, 100), a = between(R, -40, 40), s2 = between(R, 0.6, 1.1); return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${r1(s2)})"><path d="M0 0L-5 -3L-5 2L0 4L5 2L5 -3Z" fill="#e8f8ff" opacity=".85"/></g>`; }).join('');
  return svg(defsU([[0, '#0a1a3a'], [0.6, '#1e4a7a'], [1, '#3a6a8a']]), [
    rect('url(#sky)'), ...[14, 38, 162, 186].map((x) => path(`M${x - 10} 124V8h20v116Z`, '#16304e')).join(''),
    ...[14, 38, 162, 186].map((x, i) => stroke(`M${x - 10} 30h20M${x - 10} 56h20M${x - 10} 82h20M${x - 10} 108h20`, 1, '#0a1a30')).join(''),
    ...[14, 38, 162, 186].map((x) => path([24, 50, 76, 102].map((y) => `M${x - 8} ${y}h3v-10h-3ZM${x - 4} ${y}h2v-9h-2ZM${x - 1} ${y}h3v-11h-3ZM${x + 3} ${y}h2v-8h-2Z`).join(''), '#3a6a9a')).join(''),
    ground(124, '#0c1a30'), pool('bk', bx, by, 40, '#8ad8ff', 0.75), rays(bx, by, 10, 34, 16, '#bfeaff', 0.8, 0.45),
    g('filter="url(#rim)"', [path(`M48 ${r1(s.b.hipY + 3)}h34v4H52v${r1(121 - s.b.hipY)}h-4ZM78 ${r1(s.b.hipY + 6)}h4v${r1(118 - s.b.hipY)}h-4ZM48 ${r1(s.b.hipY + 4)}l-4 -30h4l4 30Z`, SIL), s.svg]),
    `<g transform="translate(${bx} ${by}) scale(2.4)"><path d="M0 0L-7 -3L-7 3L0 5L7 3L7 -3Z" fill="#f4fbff" stroke="#6ac8ff" stroke-width=".4"/><path d="M0 0V5M-6 -1h4M-6 1h4M2 -1h4M2 1h4" stroke="#6aa8d8" stroke-width=".3"/></g>`,
    pages, stroke(`M${bx - 8} ${by - 6}q10 -20 30 -30M${bx + 4} ${by - 8}q14 -10 26 -6`, 0.6, '#bfeaff', 'opacity=".6" stroke-dasharray="1 2"'),
    sparkles(R, 10, 100, 20, 180, 100, '#e8f8ff', 1.6),
  ]);
}

/** U enchantment 3: a wolf frozen in mid-leap inside a floating prism of blue ice, a clock-rune of stopped time above it and a robed mage holding the spell from the snow. */
export function eu3() {
  const R = rng(92003);
  const m = robed(32, 126, 48, { armR: [1.1, -0.3, 2.3, -0.7], armL: [0.3, 1.1, 0.5, 2.1] }, 1);
  const ice = 'M74 42L116 32L148 52L152 94L118 110L66 100L48 74Z';
  return svg(defsU([[0, '#0a1a44'], [0.55, '#4a8ac0'], [1, '#d8f0ff']]), [
    rect('url(#sky)'), path('M-6 110L30 70L56 96L90 60L130 98L160 66L206 108V146H-6Z', '#a8c8e0'), path('M30 70L38 80L46 78ZM90 60L100 72L108 70ZM160 66L170 78L178 74Z', '#f4fbff'),
    ground(122, '#dcecf8'), pool('ice', 110, 72, 56, '#bfeaff', 0.6),
    g('filter="url(#rim)"', [wolfP(112, 78, 1.15, -14), m.svg]),
    path(ice, '#bfeaff', 'opacity=".28"'), path(ice, 'none', 'stroke="#f4fbff" stroke-width="1.2" stroke-linejoin="round"'), stroke('M74 42L102 62L148 52M102 62L118 110M102 62L48 74', 0.5, '#f4fbff', 'opacity=".7"'),
    glowGlyph(110, 16, 11, '#e8f8ff', 12), stroke('M110 16V9M110 16l5 3', 1, '#ffffff'),
    stroke(`M${r1(m.b.hands.R[0])} ${r1(m.b.hands.R[1])}Q60 70 72 72`, 1.2, '#bfeaff', 'opacity=".7" stroke-dasharray="2 2"'),
    specks(R, 40, 0, 0, 200, 130, '#ffffff', 0.4, 1.1, 0.85),
  ]);
}

/** U enchantment 4: a hooded trickster standing in the mist while four see-through blue illusions of herself fan out to either side in different poses. */
export function eu4() {
  const R = rng(92004);
  const real = robed(100, 124, 60, { armL: [-0.3, 1.0, -0.8, 1.6], armR: [0.9, 0.4, 1.8, -0.2] }, 1);
  const copies = [
    [robed(62, 122, 56, { armL: [-0.3, 1.0, -0.8, 1.6], armR: [0.9, 0.0, 1.8, -0.6] }, 1), 0.42],
    [robed(138, 122, 56, { armL: [0.9, 0.0, 1.8, -0.6], armR: [-0.3, 1.0, -0.8, 1.6] }, -1), 0.42],
    [robed(26, 120, 50, { armL: [0.3, 1.1, 0.4, 2.1], armR: [0.9, 0.4, 1.8, -0.2] }, 1), 0.3],
    [robed(174, 120, 50, { armL: [0.9, 0.4, 1.8, -0.2], armR: [0.3, 1.1, 0.4, 2.1] }, -1), 0.3],
  ];
  const mirage = ([c, op]) => `<g opacity="${op}" filter="url(#soft)"><g fill="#8ad8ff">${c.svg.replaceAll(SIL, '#8ad8ff')}</g></g><g opacity="${op + 0.1}"><g fill="#6ab8f0">${c.svg.replaceAll(SIL, '#6ab8f0')}</g></g>`;
  return svg(defsU([[0, '#0a0e30'], [0.6, '#2a4a8a'], [1, '#6a9ac8']]), [
    rect('url(#sky)'), ridge(R, 100, 5, 5, '#20386a'), ground(120, '#1a2a4a'),
    ...copies.map(mirage), stroke('M40 70q10 -6 20 0M140 70q10 -6 20 0M76 50q24 -14 48 0', 0.8, '#bfeaff', 'opacity=".6" stroke-dasharray="2 3"'),
    pool('me', 100, 90, 34, '#6ac8ff', 0.5),
    g('filter="url(#rim)"', [real.svg, path(blade(real.b.hands.R[0], real.b.hands.R[1], -30, 10, 1.6), SIL)]),
    path(cloud(20, 126, 30) + cloud(80, 128, 34) + cloud(140, 126, 30) + cloud(196, 128, 30), '#bfdcf8', 'opacity=".45" filter="url(#soft)"'),
    sparkles(R, 14, 10, 20, 190, 110, '#e8f8ff', 1.6),
  ]);
}

/** U enchantment 5: a wizard's tower on a sea rock encircled by a spinning wall of risen water, a rune hanging above it while a storm and lightning rage harmlessly outside. */
export function eu5() {
  const R = rng(92005);
  const tower = 'M92 98V46l-4 -4h24l-4 4V98ZM88 42l12 -18 12 18ZM80 104Q84 92 100 94Q118 92 122 104Z';
  return svg(defsU([[0, '#040818'], [0.55, '#163a64'], [1, '#2a6a8a']], [lin('wall', [[0, '#e8f8ff', 0.9], [0.4, '#6ac8ff', 0.55], [1, '#1a5a8a', 0.3]])]), [
    rect('url(#sky)'), path(cloud(16, 20, 40) + cloud(186, 16, 44), '#0e1a30'),
    zap(bolt(18, 20, 6, 96, 7), 1.1, '#8ad8ff', '#f4fbff'), zap(bolt(186, 18, 194, 92, 11), 1.1, '#8ad8ff', '#f4fbff'),
    ground(98, '#0e3456'), stroke('M0 108h30M160 112h40M10 124h40M150 128h30', 0.8, '#6ac8ff', 'opacity=".4"'),
    path('M28 104Q100 86 172 104V60Q100 42 28 60Z', 'url(#wall)'),
    pool('t', 100, 60, 34, '#bfeaff', 0.5),
    g('filter="url(#rim)"', [path(tower, SIL)]), path('M98 56h4v7h-4ZM98 74h4v7h-4Z', '#bfeaff'),
    path('M28 104Q100 124 172 104V66Q100 86 28 66Z', 'url(#wall)', 'opacity=".75"'),
    stroke('M28 66Q100 86 172 66M30 80Q100 100 170 80M28 60Q100 42 172 60', 1, '#f4fbff', 'opacity=".75"'), stroke('M40 92Q100 110 160 92', 0.6, '#f4fbff', 'opacity=".5"'),
    path(cloud(40, 104, 12) + cloud(100, 114, 16) + cloud(160, 104, 12), '#e8f8ff', 'opacity=".8"'),
    glowGlyph(100, 14, 9, '#bfeaff', 8),
    specks(R, 30, 20, 30, 180, 110, '#e8f8ff', 0.3, 1, 0.8),
  ]);
}

/** U enchantment 6: a floating island carrying a domed library tower above the clouds, a waterfall spilling off its edge, books circling it like birds and a lone scholar climbing a stair of drifting stones. */
export function eu6() {
  const R = rng(92006);
  const isle = 'M40 70Q100 60 160 70L150 80L130 104L112 128L100 138L88 120L70 100L52 84Z';
  const lib = 'M80 70V44h40v26ZM76 46Q100 18 124 46ZM98 28V14h4v14ZM60 70V56h16v14ZM124 70V58h14v12Z';
  const climber = biped({ x: 0, ground: 0, h: 14, stance: 1.1, armL: [0.3, 1.0, 0.4, 1.8], armR: [0.6, 0.6, 1.0, 1.2] });
  return svg(defsU([[0, '#1a4a8a'], [0.55, '#5aa0d8'], [1, '#c8ecff']], [lin('fall', [[0, '#e8f8ff', 0.95], [1, '#8ad8ff', 0.2]])]), [
    rect('url(#sky)'), moon(170, 22, 6, '#ffffff', 2),
    path(cloud(30, 120, 40) + cloud(100, 132, 50) + cloud(176, 122, 40), '#e8f8ff', 'opacity=".9"'),
    pool('lib', 100, 50, 50, '#e8f8ff', 0.5),
    path('M150 74Q156 74 156 84V130h-8V84Z', 'url(#fall)'),
    g('filter="url(#rim)"', [path(isle, SIL), path(lib, SIL), ...[[34, 96], [22, 110], [44, 84]].map(([x, y]) => path(`M${x - 6} ${y}h12l-3 5h-6Z`, SIL)), `<g transform="translate(26 110)">${fig(climber)}</g>`]),
    path('M90 70V56a10 10 0 0 1 20 0V70Z', '#8ad8ff', 'opacity=".9"'), path('M84 52h4v6h-4ZM112 52h4v6h-4Z', '#bfeaff'),
    ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return book(100 + Math.cos(a) * 62, 48 + Math.sin(a) * 18, 1.1, between(R, -30, 30)); }),
    stroke('M38 48Q100 20 162 48', 0.6, '#ffffff', 'opacity=".5" stroke-dasharray="1 3"'),
    sparkles(R, 12, 20, 10, 180, 100, '#ffffff', 1.8),
  ]);
}

/** U enchantment 7: a colossal tidal wave stopped dead and turned to glowing ice over a harbor city, ships hanging frozen in its curl beneath a giant clock-rune of halted time. */
export function eu7() {
  const R = rng(92007);
  const ship = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>`;
  const iceW = 'M-10 124L8 114L30 100L50 84L70 64L88 46L106 30L126 18L148 12L168 14L184 22L194 34L192 48L184 44L180 56L172 46L166 58L160 46L152 54L146 44L140 52L134 66L130 84L132 104L138 124Z';
  const facets = [['M70 64L106 30L104 70Z', '#ffffff', 0.35], ['M106 30L148 12L130 40Z', '#ffffff', 0.5], ['M130 40L148 12L168 14L150 38Z', '#e8f8ff', 0.6], ['M150 38L168 14L184 22L178 36Z', '#ffffff', 0.45], ['M30 100L70 64L80 104Z', '#1e5a8e', 0.35], ['M104 70L130 40L134 66Z', '#1e5a8e', 0.4], ['M80 104L104 70L132 104Z', '#ffffff', 0.2]];
  const facetLines = 'M70 64L104 70L106 30M104 70L130 40L150 38L178 36L194 34M130 40L134 66M30 100L80 104L104 70M80 104L138 124M104 70L132 104';
  const RS = rng(92070); let sky = 'M-6 146V128', lamps = '';
  for (let x = -6; x < 206;) { const w = between(RS, 7, 14), h = between(RS, 4, 14), t = RS(); sky += `H${r1(x)}V${r1(128 - h)}` + (t > 0.7 ? `l${r1(w / 2)} ${r1(-w * 0.7)}l${r1(w / 2)} ${r1(w * 0.7)}` : `h${r1(w)}`); if (RS() > 0.5) lamps += `M${r1(x + w / 2 - 1)} ${r1(130 - h * 0.5)}h2v2h-2Z`; x += w; sky += `V128`; }
  sky += 'H206V146Z';
  return svg(defsU([[0, '#081a40'], [0.55, '#3a78b0'], [1, '#bfe4f8']], [lin('icew', [[0, '#f4fbff'], [0.5, '#8ad8ff'], [1, '#1e5a8e']])]), [
    rect('url(#sky)'), glowGlyph(48, 30, 22, '#e8f8ff', 12), stroke('M48 30V14M48 30l12 6', 1.6, '#ffffff'),
    path(iceW, '#8ad8ff', 'opacity=".5" filter="url(#glow)"'), path(iceW, 'url(#icew)'),
    ...facets.map(([d, c, o]) => path(d, c, `opacity="${o}"`)),
    path(iceW, 'none', 'stroke="#f4fbff" stroke-width="1.1" stroke-linejoin="round"'), stroke(facetLines, 0.6, '#f4fbff', 'opacity=".8"'),
    g('filter="url(#rim)"', [ship(120, 64, 0.8, -40), ship(150, 46, 0.6, -70), ship(80, 96, 0.7, -20)]),
    ground(122, '#0e2a4a'),
    g('filter="url(#rim)"', [path(sky, SIL)]), path(lamps, '#ffd890'),
    sparkles(R, 14, 10, 10, 190, 110, '#ffffff', 2), specks(R, 30, 0, 0, 200, 120, '#e8f8ff', 0.3, 1, 0.8),
  ]);
}

/** U enchantment 8: an enormous eye of mind-magic opening across the sky inside rings of runes, the ocean below rising in spiraling columns toward it as islands float free, while a tiny mage on a cliff holds it open. */
export function eu8() {
  const R = rng(92008);
  const m = robed(176, 116, 30, { armL: [0.6, -1.0, 0.6, -2.4], armR: [0.6, -1.0, 0.8, -2.4] }, -1);
  const column = (x0, x1, seed) => { const Q = rng(seed); const pts = [[x0, 116, 10]]; for (let i = 1; i <= 6; i++) { const t = i / 6; pts.push([x0 + (x1 - x0) * t + between(Q, -6, 6), 116 - t * 70, 10 - t * 8]); } return taper(pts); };
  return svg(defsU([[0, '#02041a'], [0.5, '#14306a'], [1, '#3a8ac0']], [lin('col', [[0, '#e8f8ff', 0.9], [1, '#2a7ab8', 0.6]])]), [
    rect('url(#sky)'), pool('eye', 100, 40, 100, '#6ac8ff', 0.55),
    glowGlyph(100, 40, 70, '#bfeaff', 20), glyph(100, 40, 52, '#8ad8ff', 14),
    `<g transform="translate(100 40) scale(4.2)">${eye(0, 0, 9, '#bfeaff')}</g>`, circ(100 + 9 * 4.2 * 0.25, 40 - 9 * 4.2 * 0.1, 3, '#ffffff'),
    ...[[40, 70, 11], [80, 88, 12], [124, 110, 13], [160, 128, 14]].map(([a, b, s]) => path(column(a, b, s), 'url(#col)', 'opacity=".75"')),
    ground(116, '#0e3a64'), stroke('M0 122h40M60 126h50M130 124h40M20 132h50', 0.8, '#8ad8ff', 'opacity=".5"'),
    g('filter="url(#rim)"', [path('M20 86Q34 80 48 86L40 94L32 98Z', SIL), path('M136 70Q150 64 164 70L156 80L148 84Z', SIL), path('M60 50Q70 46 80 50L74 56Z', SIL), pine(30, 84, 8, SIL), pine(150, 68, 9, SIL),
      path('M-6 146V124h6v-6h4v6h8v-8l3 -5 3 5v8h8v-4h8v4h10v22Z', SIL), path('M206 146V116H160L152 146Z', SIL), m.svg]),
    sparkles(R, 18, 0, 0, 200, 110, '#e8f8ff', 2), specks(R, 40, 0, 0, 200, 120, '#bfeaff', 0.3, 1, 0.8),
  ]);
}
