// Four- and five-color creatures.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, solid, grass } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing, birdHead, tailFan } from './pairs1.mjs';
import { blade, horns, membraneWing, fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const noHead = (b) => `<g fill="${SIL}">${b.far}${b.near.replace(/<path d="[^"]*" transform="translate[^"]*"\/>$/, '')}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const MANA = { W: '#fff4c0', U: '#6ab8ff', B: '#b07ad8', R: '#ff6a3a', G: '#6ad86a' };
const skyOf = (cols) => lin('sky', [[0, '#0e0c1e'], [0.5, '#3a2a5a'], [1, cols.length === 5 ? '#d8b0e8' : '#c8a8c0']]);
const motes = (cx, cy, r, cols, size = 4) => cols.split('').map((c, i) => { const a = -Math.PI / 2 + (i / cols.length) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; return pool(`m${c}${Math.round(cx)}${Math.round(cy)}`, x, y, size * 3, MANA[c], 0.9) + circ(x, y, size * 0.5, '#ffffff'); }).join('');
const prism = (cols) => lin('prism', cols.split('').map((c, i, a) => [i / (a.length - 1), MANA[c]]), 1, 0);
const reptileHead = (x, y, s, open = 1) => `M${r1(x - 6 * s)} ${r1(y - 4 * s)}L${r1(x + 4 * s)} ${r1(y - 8 * s)}L${r1(x + 18 * s)} ${r1(y - 6 * s)}L${r1(x + 26 * s)} ${r1(y - 2 * s)}L${r1(x + 12 * s)} ${r1(y)}L${r1(x + 24 * s)} ${r1(y + 4 * s * open)}L${r1(x + 8 * s)} ${r1(y + 6 * s)}L${r1(x - 6 * s)} ${r1(y + 6 * s)}Z`;

/** UBRG 4: a three-headed chimera (roaring lion, bearded goat, serpent tail) prowling among broken pillars. */
export function ubrg4() {
  const R = rng(40004);
  const body = smooth([[50, 98], [58, 86], [80, 84], [98, 86], [114, 80], [130, 82], [138, 94], [128, 106], [100, 104], [74, 106], [54, 104]]);
  const legs = [taper([[128, 100, 11], [132, 114, 7], [130, 124, 6]]), taper([[116, 102, 10], [114, 116, 6.5], [118, 124, 5.5]]), taper([[56, 100, 14], [66, 112, 7], [58, 120, 5], [60, 124, 4.6]]), taper([[70, 102, 12], [78, 114, 6.5], [72, 120, 4.6], [76, 124, 4.4]])];
  let mane = '';
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, r = i % 2 ? 11 : 16; mane += `${i ? 'L' : 'M'}${r1(136 + Math.cos(a) * r)} ${r1(78 + Math.sin(a) * r * 0.95)}`; }
  mane += 'Z';
  const lion = 'M138 70L148 66L156 70L164 66L168 70L162 76L170 80L164 86L156 84L150 90L140 88L134 82Z';
  const goatNeck = taper([[100, 86, 12], [102, 70, 8]]);
  const goat = smooth([[96, 68], [100, 58], [108, 58], [116, 66], [112, 70], [102, 72]]) + 'M102 60C96 50 88 50 86 56C92 54 96 56 100 62ZM106 58C104 48 98 44 94 46C100 48 102 52 104 60ZM110 70l2 7 2 -6Z';
  const serpent = taper([[52, 98, 6], [36, 88, 4.6], [30, 70, 3.8], [40, 58, 3.2]]) + reptileHead(40, 56, 0.6, 1.6);
  const pillars = 'M12 124V80h8v44ZM10 80h12v-4H10ZM176 124V92l8 -6v38ZM188 124V70h6v54Z';
  return svg(
    [skyOf('UBRG'), rimFilter('rim', '#f0d8ff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 140, 50, 60, '#ff9a6a', 0.5), pool('l2', 40, 50, 50, '#6ad8a0', 0.4),
      peaks(R, 118, 20, 40, 6, '#2a1e3a', 'opacity=".7"'),
      path(pillars, '#2a2040'), path('M-6 124H206V146H-6Z', '#1a1428'), path('M40 128l10 4 6 -2M120 132l14 2', 'none', 'stroke="#3a2a4a" stroke-width="1.2"'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(serpent, SIL), path(body, SIL), path(goatNeck, SIL), path(goat, SIL), path(mane, SIL), path(lion, SIL)]),
      path('M162 76l2 3 2 -3M158 84l2 -3 2 3', 'none', 'stroke="#ffffff" stroke-width=".6"'),
      eye(150, 72, 1, '#ff6a3a'), eye(108, 62, 0.8, '#b07ad8'), eye(50, 54, 0.7, '#6ad86a'), pool('ge', 40, 56, 8, '#6ab8ff', 0.5),
      specks(R, 20, 0, 0, 200, 110, '#f0d8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WBRG 4: a horned tribal champion raising a totem spear hung with four charms. */
export function wbrg4() {
  const R = rng(41004);
  const b = biped({ x: 96, ground: 128, h: 76, build: 1.3, stance: 1.2, armL: [-0.5, 1.1, -0.7, 2.1], armR: [0.6, -0.8, 0.6, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const top = ry - 50;
  const charms = 'WBRG'.split('').map((c, i) => `<circle cx="${r1(rx + (i % 2 ? 5 : -5))}" cy="${r1(top + 12 + i * 7)}" r="2.6" fill="${MANA[c]}" stroke="${SIL}" stroke-width=".6"/>` + stroke(`M${r1(rx)} ${r1(top + 10 + i * 7)}L${r1(rx + (i % 2 ? 5 : -5))} ${r1(top + 10 + i * 7)}`, 0.5)).join('');
  const cape = smooth([[hx - u * 1.1, b.shoulderY], [hx - u * 2.8, b.hipY + u * 0.8], [hx - u * 2.6, b.ground - u * 0.5, 0], [hx - u * 0.8, b.waistY]]);
  return svg(
    [skyOf('WBRG'), fireGrad(), rimFilter('rim', '#fff0d0', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', rx, top, 50, '#fff0c0', 0.5),
      peaks(R, 124, 20, 44, 5, '#3a2418', 'opacity=".8"'),
      path('M-6 128H206V146H-6Z', '#2a1a10'),
      shadow(96, 129, 34),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(horns(b, 1.0), SIL), stroke(`M${r1(rx)} ${r1(ry + 40)}V${r1(top)}`, 2.2), path(`M${r1(rx - 2)} ${r1(top)}l2 -10 2 10Z`, SIL), grip(rx, ry, -90, u * 0.55, SIL, '#000')]),
      charms,
      path(`M${r1(hx - u * 0.5)} ${r1(hy)}l${r1(u * 0.3)} ${r1(u * 0.2)}M${r1(hx + u * 0.5)} ${r1(hy)}l${r1(-u * 0.3)} ${r1(u * 0.2)}`, 'none', 'stroke="#ff6a3a" stroke-width="1"'),
      eye(hx - u * 0.2, hy - u * 0.05, u * 0.11, '#fff0c0'), eye(hx + u * 0.2, hy - u * 0.05, u * 0.11, '#fff0c0', -1),
      specks(R, 20, 0, 0, 200, 110, '#fff0d0', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBG 4: a moss-covered stone ancestor golem with glowing rune eyes. */
export function wubg4() {
  const R = rng(42004);
  const b = biped({ x: 96, ground: 130, h: 84, build: 1.6, stance: 1.0, armL: [-0.4, 1.3, -0.3, 2.4], armR: [0.4, 1.3, 0.3, 2.4] });
  const u = b.unit, [hx, hy] = b.head;
  const rock = (cx, cy, r, seed) => { const Rr = rng(seed); return `M${Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + between(Rr, -0.2, 0.2), rr = r * between(Rr, 0.75, 1.15); return `${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; }).join('L')}Z`; };
  const rocks = [rock(hx, hy, u * 0.9, 1), rock(hx - u * 1.5, b.shoulderY, u * 0.9, 2), rock(hx + u * 1.5, b.shoulderY, u * 0.9, 3), rock(...b.hands.L, u * 0.7, 4), rock(...b.hands.R, u * 0.7, 5)].join('');
  let moss = '';
  for (let i = 0; i < 14; i++) { const x = hx - u * 1.6 + i * u * 0.25; moss += `M${r1(x)} ${r1(b.shoulderY - u * 0.4)}q1 ${r1(u * 0.5)} -1 ${r1(u * 1.0)}`; }
  let runes = '';
  for (let i = 0; i < 5; i++) { const y = b.shoulderY + u * (0.8 + i * 0.5); runes += `M${r1(hx - 3)} ${r1(y)}h6M${r1(hx)} ${r1(y - 2)}v4`; }
  return svg(
    [skyOf('WUBG'), rimFilter('rim', '#e8fff0', 0, -1), blur('soft', 1.4), blur('glow', 1.6)],
    [
      rect('url(#sky)'), pool('l', 100, 60, 80, '#c8f0e0', 0.5),
      g('', Array.from({ length: 12 }, (_, i) => pine(i * 18 + between(R, -4, 4), 130, between(R, 26, 40), '#1e3a2e'))),
      path('M-6 130H206V146H-6Z', '#1a2a20'),
      g('filter="url(#rim)"', [noHead(b), path(rocks, SIL)]),
      stroke(moss, 1.6, '#4a7a3a'), path(runes, 'none', 'stroke="#8affd8" stroke-width="1.6" filter="url(#glow)"'), path(runes, 'none', 'stroke="#e8fff8" stroke-width=".5"'),
      `<rect x="${r1(hx - u * 0.5)}" y="${r1(hy - 1.4)}" width="${r1(u * 0.35)}" height="2.4" fill="#8affd8"/><rect x="${r1(hx + u * 0.15)}" y="${r1(hy - 1.4)}" width="${r1(u * 0.35)}" height="2.4" fill="#8affd8"/>`,
      motes(hx, hy - u * 2.2, 14, 'WUBG', 2.6),
      specks(R, 20, 0, 0, 200, 110, '#e8fff0', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBG 7: a colossal spirit whale swimming through the night sky above a forest. */
export function wubg7() {
  const R = rng(42007);
  const whale = smooth([[20, 70], [40, 50], [80, 40], [130, 42], [168, 54], [184, 66], [176, 76], [140, 84], [96, 86], [56, 82], [30, 78]]);
  const fluke = 'M24 72L4 54L10 70L2 88L24 76Z';
  const fin = taper([[110, 80, 8], [124, 96, 4], [130, 104, 1]]);
  const grooves = Array.from({ length: 6 }, (_, i) => `M${130 + i * 6} ${78 - i}q10 -2 18 -8`).join('');
  return svg(
    [lin('sky', [[0, '#04081a'], [0.6, '#1a2a4a'], [1, '#3a5a5a']]), rimFilter('rim', '#c8f0ff', 0, -1), blur('soft', 1.6), blur('glow', 3)],
    [
      rect('url(#sky)'), specks(R, 60, 0, 0, 200, 110, '#ffffff', 0.3, 1, 0.8),
      moon(40, 24, 10, '#f0f8ff', 2),
      path(whale, '#a8e8ff', 'opacity=".25" filter="url(#glow)"'),
      g('filter="url(#rim)"', [path(whale + fluke, SIL), path(fin, SIL)]),
      path(grooves, 'none', 'stroke="#c8f0ff" stroke-width=".6" opacity=".6"'), eye(160, 62, 1.2, '#c8f0ff'),
      motes(96, 62, 18, 'WUBG', 3),
      ...Array.from({ length: 10 }, () => `<circle cx="${r1(between(R, 20, 180))}" cy="${r1(between(R, 86, 110))}" r="${r1(between(R, 0.6, 1.6))}" fill="none" stroke="#c8f0ff" stroke-width=".5"/>`).join(''),
      g('', Array.from({ length: 34 }, (_, i) => pine(i * 6 + between(R, -2, 2), 146, between(R, 10, 20), '#0e1e1a'))),
      ...[[60, 140], [130, 140]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 7 }).near}</g>`).join(''),
    ],
  );
}

/** WUBR 4: an artificer mage floating inside a turning halo of blades. */
export function wubr4() {
  const R = rng(43004);
  const b = biped({ x: 100, ground: 110, h: 66, build: 0.95, robe: 0.8, armL: [0.9, 0.3, 1.6, -0.4], armR: [0.9, 0.3, 1.6, -0.4] });
  const u = b.unit, [hx, hy] = b.head;
  const ring = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, cx = hx + Math.cos(a) * 44, cy = b.shoulderY + u * 1.2 + Math.sin(a) * 30; return `<path d="${blade(0, 0, 0, 14, 3)}" fill="#c8d0e0" stroke="${SIL}" stroke-width=".6" transform="translate(${r1(cx)} ${r1(cy)}) rotate(${r1((a * 180) / Math.PI + 90)})"/>`; }).join('');
  const hoodD = smooth([[hx - u * 0.9, hy + u * 1.0], [hx - u * 1.0, hy - u * 0.1], [hx - u * 0.3, hy - u * 1.2, 0], [hx + u * 0.6, hy - u * 0.8], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]);
  return svg(
    [skyOf('WUBR'), rimFilter('rim', '#f0e8ff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 70, 70, '#c8b0ff', 0.5),
      path('M-6 128H206V146H-6Z', '#1a1428'), path('M30 128V96h10v32ZM160 128V90h10v38Z', '#2a2040'),
      `<ellipse cx="${r1(hx)}" cy="${r1(b.shoulderY + u * 1.2)}" rx="44" ry="30" fill="none" stroke="#c8b0ff" stroke-width=".6" stroke-dasharray="2 3"/>`,
      g('filter="url(#rim)"', [fig(b), path(hoodD, SIL)]),
      ring, motes(hx, b.shoulderY + u * 1.2, 0.01, 'W', 1),
      ...[b.hands.L, b.hands.R].map(([x, y], i) => pool(`h${i}`, x, y, 8, i ? '#ff8a6a' : '#8ac8ff', 0.9)).join(''),
      eye(hx - u * 0.2, hy + u * 0.1, u * 0.1, '#f0e8ff'), eye(hx + u * 0.2, hy + u * 0.1, u * 0.1, '#f0e8ff', -1),
      specks(R, 20, 0, 0, 200, 110, '#f0e8ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBR 7: a clockwork dragon of brass plates and gears, steam venting from its jaws. */
export function wubr7() {
  const R = rng(43007);
  const body = taper([[50, 104, 12], [76, 88, 18], [104, 74, 15], [122, 58, 11], [134, 44, 9]]);
  const head = reptileHead(132, 40, 1.3, 1.4);
  const legs = taper([[90, 84, 9], [96, 100, 6], [104, 102, 4]]) + taper([[66, 96, 10], [70, 112, 6], [78, 114, 4]]);
  const tail = taper([[52, 104, 9], [30, 112, 5], [12, 104, 2]]);
  const W = membraneWing(96, 78, 82, 52, -1);
  const gear = (cx, cy, r, teeth) => { let d = ''; for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.25; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + 'Z'; };
  const gears = gear(86, 86, 6, 8) + gear(106, 72, 5, 7) + gear(70, 96, 4, 6);
  let plates = '';
  for (let i = 0; i < 7; i++) { const t = i / 6, x = 56 + t * 74, y = 98 - t * 52; plates += `M${r1(x - 4)} ${r1(y - 4)}l4 -6 4 6`; }
  return svg(
    [skyOf('WUBR'), rimFilter('rim', '#ffe8c0', 0.4, -0.9), blur('soft', 1.4), blur('steam', 3)],
    [
      rect('url(#sky)'), pool('l', 150, 60, 60, '#ffd08a', 0.6),
      path('M-6 130H206V146H-6Z', '#1a1428'), path('M20 130V100h14v30ZM150 130V96h10v34Z', '#2a2040'),
      g('filter="url(#rim)"', [path(W.skin, SIL), path(tail, SIL), path(body, SIL), path(legs, SIL), path(head, SIL), path(plates, SIL)]),
      stroke(W.bones, 1, '#c8a060', 'opacity=".8"'), path(gears, '#c8a060', 'opacity=".85"'),
      path('M162 38C172 30 182 30 192 22C190 34 182 40 168 44Z', '#e8e8f0', 'opacity=".55" filter="url(#steam)"'),
      eye(146, 36, 1.1, '#8ac8ff'),
      specks(R, 20, 0, 0, 200, 110, '#ffe8c0', 0.2, 0.7, 0.7),
    ],
  );
}

/** WURG 3: a radiant fox spirit trotting through a moonlit meadow, three fat bushy glowing tails with white tips streaming from its rump. */
export function wurg3() {
  const R = rng(44003);
  const body = smooth([[70, 98], [76, 90], [96, 88], [112, 88], [122, 92], [124, 100], [112, 104], [90, 106], [76, 104]]);
  const neck = taper([[116, 92, 10], [126, 84, 7]]);
  const head = 'M120 86L126 78L128 68L133 76L137 70L139 79L146 83L156 88L142 92L126 92Z';
  const ruff = 'M116 96l-2 8 4 -2 0 6 4 -4 2 4 2 -8Z';
  const legs = [taper([[116, 100, 4.6], [126, 108, 3.2], [132, 114, 2.4]]) + 'M130 114h5l-1 2h-4Z', taper([[110, 102, 4.6], [104, 112, 3.2], [100, 118, 2.4]]) + 'M97 118h5l-1 2h-4Z', taper([[78, 100, 6.4], [86, 108, 3.6], [92, 116, 2.6]]) + 'M90 116h5l-1 2h-4Z', taper([[84, 102, 5.6], [76, 110, 3.4], [70, 118, 2.4]]) + 'M67 118h5l-1 2h-4Z'];
  const brush = (ang, L) => { const x0 = 72, y0 = 96; const P = (t, o) => { const x = x0 + Math.cos(ang) * L * t, y = y0 + Math.sin(ang) * L * t, nx = -Math.sin(ang), ny = Math.cos(ang); return [x + nx * o, y + ny * o]; }; const top = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t, i) => P(t, (3 + Math.sin(t * Math.PI) * 8) * (i % 2 ? 1.12 : 1))); const bot = [0.9, 0.75, 0.6, 0.45, 0.3, 0.15, 0].map((t, i) => P(t, -(3 + Math.sin(t * Math.PI) * 8) * (i % 2 ? 1.12 : 1))); const tip = P(1.08, 0); return { d: smooth([...top, [tip[0], tip[1], 0], ...bot]), tip: P(0.95, 0) }; };
  const tails = [['#fff4c0', -1.95, 50], ['#ff8a5a', -2.55, 56], ['#6ab8ff', -3.1, 50]].map(([c, a, L]) => [c, brush(a, L)]);
  const flowers = Array.from({ length: 10 }, () => { const x = between(R, 10, 190), y = between(R, 120, 140); return `<circle cx="${r1(x)}" cy="${r1(y)}" r="1.2" fill="#fff4c0" opacity=".8"/>`; }).join('');
  return svg(
    [lin('sky', [[0, '#0a1a2a'], [0.6, '#2a3a5a'], [1, '#6a6a7a']]), rimFilter('rim', '#fff4e0', 0.4, -0.9), blur('soft', 1.4), blur('glow', 2.4)],
    [
      rect('url(#sky)'), moon(160, 30, 12, '#fffbe8', 3),
      path('M-6 116H206V146H-6Z', '#1a2a20'), grass(R, 114, 140, 40, '#2a3a28', 4, 9), flowers,
      ...tails.map(([c, t]) => path(t.d, c, 'opacity=".7" filter="url(#glow)"')).join(''),
      g('filter="url(#rim)"', [...tails.map(([, t]) => path(t.d, SIL)), ...legs.map((d) => path(d, SIL)), path(body, SIL), path(neck, SIL), path(ruff, SIL), path(head, SIL)]),
      ...tails.map(([c, t]) => path(t.d, c, 'opacity=".45"') + `<circle cx="${r1(t.tip[0])}" cy="${r1(t.tip[1])}" r="4" fill="#ffffff" opacity=".9"/>`).join(''),
      eye(140, 84, 0.9, '#fff4c0'),
      specks(R, 30, 0, 80, 200, 140, '#fff4c0', 0.3, 0.9, 0.8),
    ],
  );
}

/** WURG 4: a long-necked phoenix of many-colored fire rising above its burning twig nest on a cliff. */
export function wurg4() {
  const R = rng(44004);
  const body = smooth([[94, 80], [96, 66], [104, 60], [112, 64], [112, 78], [104, 88]]);
  const neck = taper([[106, 62, 6], [112, 48, 4], [108, 36, 3.6]]);
  const head = birdHead(110, 34, 0.75);
  const crest = 'M106 30l-6 -10 4 2 -2 -8 5 7 2 -8 2 9 3 -5 -1 9Z';
  const wl = spreadWing(100, 64, 66, 46, -1, 8), wr = spreadWing(108, 64, 66, 46, 1, 8);
  const plumes = [-1, 0, 1].map((k) => taper([[104, 84, 5], [104 + k * 8, 104, 4], [104 + k * 16, 124, 1]])).join('');
  const nest = 'M70 128Q100 138 130 128L126 120Q100 126 74 120Z';
  let twigs = '';
  for (let i = 0; i < 14; i++) { const x = 74 + i * 4; twigs += `M${x} ${r1(122 + Math.sin(i) * 2)}l${r1(between(R, -6, 6))} ${r1(between(R, -6, -2))}`; }
  return svg(
    [skyOf('WURG'), prism('WURG'), fireGrad(), rimFilter('rim', '#fff4c0', 0, -1), blur('soft', 1.4), blur('glow', 2.5)],
    [
      rect('url(#sky)'), pool('l', 100, 70, 80, '#ffb070', 0.6),
      path('M40 146V128H160L170 146Z', '#2a1a14'),
      path(wl + wr, 'url(#prism)', 'opacity=".85" filter="url(#glow)"'), path(wl + wr, 'url(#prism)'), path(plumes, 'url(#prism)', 'opacity=".85"'),
      g('filter="url(#rim)"', [path(body, SIL), path(neck, SIL), path(head, SIL), stroke('M100 84l-4 8M106 86l2 8', 1.2)]),
      path(crest, 'url(#fire)'),
      path(nest, '#3a2418'), stroke(twigs, 1, '#5a3a24'), path(flames(R, 9, 74, 126, 124, 8, 18, 4, 7), 'url(#fire)'),
      eye(114, 32, 0.8, '#ffe04a'),
      specks(R, 30, 0, 0, 200, 120, '#ffd090', 0.3, 0.9, 0.8),
    ],
  );
}

/** WURG 5: a faceted crystal golem with shard spikes on its shoulders and fists, light leaking through cracks around a blazing sun core, in a sunlit canyon. */
export function wurg5() {
  const R = rng(44005);
  const cx = 96;
  const torso = `M${cx - 22} 48L${cx - 8} 44L${cx + 8} 44L${cx + 22} 48L${cx + 28} 62L${cx + 20} 80L${cx + 16} 92L${cx - 16} 92L${cx - 20} 80L${cx - 28} 62Z`;
  const head = `M${cx - 8} 44L${cx - 10} 34L${cx - 4} 24L${cx + 4} 22L${cx + 10} 32L${cx + 8} 44Z`;
  const armL = `M${cx - 22} 50L${cx - 34} 58L${cx - 40} 76L${cx - 32} 80L${cx - 28} 64ZM${cx - 46} 78L${cx - 30} 76L${cx - 30} 88L${cx - 38} 94L${cx - 46} 88Z`;
  const armR = `M${cx + 22} 50L${cx + 34} 40L${cx + 40} 22L${cx + 34} 18L${cx + 28} 36ZM${cx + 30} 10L${cx + 42} 6L${cx + 48} 14L${cx + 44} 22L${cx + 32} 20Z`;
  const legs = `M${cx - 16} 92L${cx - 4} 92L${cx - 8} 118L${cx - 4} 132H${cx - 22}L${cx - 18} 116ZM${cx + 4} 92L${cx + 16} 92L${cx + 18} 116L${cx + 22} 132H${cx + 4}L${cx + 8} 118Z`;
  const shards = [[cx - 24, 46, -40, 14], [cx - 16, 44, -20, 12], [cx + 16, 44, 20, 12], [cx + 24, 46, 40, 14], [cx - 38, 74, -70, 10], [cx + 38, 24, 50, 10], [cx - 40, 90, -110, 8], [cx + 46, 8, 20, 8], [cx, 22, 0, 10]].map(([x, y, a, h]) => `M${r1(x - 3)} ${r1(y)}L${r1(x + Math.sin((a * Math.PI) / 180) * h)} ${r1(y - Math.cos((a * Math.PI) / 180) * h)}L${r1(x + 3)} ${r1(y)}Z`).join('');
  const facets = `M${cx - 22} 48L${cx} 62L${cx + 22} 48M${cx - 28} 62L${cx} 62L${cx + 28} 62M${cx - 16} 92L${cx} 62L${cx + 16} 92`;
  const cracks = `M${cx} 70L${cx - 10} 56L${cx - 16} 50M${cx} 70L${cx + 11} 58L${cx + 20} 52M${cx} 70L${cx - 8} 84L${cx - 14} 90M${cx} 70L${cx + 9} 82L${cx + 12} 90M${cx} 70L${cx - 18} 70M${cx} 70L${cx + 18} 72`;
  return svg(
    [lin('sky', [[0, '#4a8ad0'], [0.55, '#bfe0f0'], [1, '#ffe8c0']]), prism('WURG'), rimFilter('rim', '#fff4c0', 0.4, -0.9), blur('soft', 1.4), blur('glow', 3)],
    [
      rect('url(#sky)'), pool('l', 40, 40, 60, '#fff8d0', 0.9),
      path('M-6 146V40L30 50L40 90L60 132H-6ZM206 146V30L176 56L170 100L150 132H206Z', '#b87a50'), path('M10 60l10 10M180 70l-8 12', 'none', 'stroke="#fff0c0" stroke-width="1" opacity=".7"'),
      path('M-6 132H206V146H-6Z', '#c8945a'),
      g('filter="url(#rim)"', [path(legs + torso + armL + armR + head + shards, SIL)]),
      path(shards, 'url(#prism)', 'opacity=".8"'), path(head, 'url(#prism)', 'opacity=".35"'), stroke(facets, 0.6, '#e8f0ff', 'opacity=".5"'),
      stroke(cracks, 2.6, '#fff0a0', 'filter="url(#glow)"'), stroke(cracks, 0.8, '#ffffff'), pool('core', cx, 70, 22, '#fff0a0', 0.95), circ(cx, 70, 5, '#ffffff'),
      path(`M${cx - 6} 32l4 2M${cx + 6} 32l-4 2`, 'none', 'stroke="#fff0a0" stroke-width="1.6"'),
      specks(R, 20, 0, 0, 200, 110, '#fff4c0', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBRG 3: a small prismatic flame elemental with flickering tongues, hovering, a faceted dark crystal heart ringed by shards and five colored motes. */
export function wubrg3() {
  const R = rng(45003);
  const cx = 100, cy = 78;
  let body = `M${cx - 14} ${cy + 14}`;
  const tongues = [[-20, -10, -28], [-12, -26, -40], [0, -30, -50], [12, -24, -38], [20, -10, -26]];
  body += `C${cx - 22} ${cy} ${cx - 22} ${cy - 10} ${cx - 18} ${cy - 18}`;
  tongues.forEach(([dx, by, ty]) => { body += `L${r1(cx + dx - 3)} ${r1(cy + by)}L${r1(cx + dx)} ${r1(cy + ty)}L${r1(cx + dx + 3)} ${r1(cy + by)}`; });
  body += `L${cx + 18} ${cy - 18}C${cx + 22} ${cy - 10} ${cx + 22} ${cy} ${cx + 14} ${cy + 14}C${cx + 8} ${cy + 24} ${cx + 4} ${cy + 30} ${cx} ${cy + 40}C${cx - 4} ${cy + 30} ${cx - 8} ${cy + 24} ${cx - 14} ${cy + 14}Z`;
  const heart = `M${cx} ${cy - 8}L${cx + 6} ${cy - 2}L${cx + 4} ${cy + 6}L${cx - 4} ${cy + 6}L${cx - 6} ${cy - 2}Z`;
  const facets = `M${cx} ${cy - 8}L${cx} ${cy + 6}M${cx - 6} ${cy - 2}L${cx + 6} ${cy - 2}M${cx - 4} ${cy + 6}L${cx} ${cy - 2}L${cx + 4} ${cy + 6}`;
  const shards = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.3; return `<path d="M-2 0L0 -6L2 0L0 3Z" transform="translate(${r1(cx + Math.cos(a) * 15)} ${r1(cy + Math.sin(a) * 15)}) rotate(${r1((a * 180) / Math.PI + 90)})"/>`; }).join('');
  const M2 = { ...MANA, B: '#3a1a5a' };
  const ms = 'WUBRG'.split('').map((c, i) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2, x = cx + Math.cos(a) * 32, y = cy + Math.sin(a) * 32; return pool(`m${c}`, x, y, 11, c === 'B' ? '#a86aff' : MANA[c], 0.9) + circ(x, y, 2.2, c === 'B' ? M2.B : '#ffffff', c === 'B' ? 'stroke="#d8b0ff" stroke-width=".8"' : ''); }).join('');
  return svg(
    [skyOf('WUBRG'), prism('WUBRG'), rimFilter('rim', '#ffffff', 0, -1), blur('soft', 1.4), blur('glow', 2)],
    [
      rect('url(#sky)'), pool('l', cx, cy, 60, '#e8c8ff', 0.5),
      path('M-6 128H206V146H-6Z', '#1a1428'), path('M40 128l6 -8 6 8M150 128l8 -10 8 10', '#2a2040'), `<ellipse cx="${cx}" cy="126" rx="14" ry="2" fill="#000" opacity=".4"/>`,
      path(body, 'url(#prism)', 'opacity=".35" filter="url(#glow)"'),
      g('filter="url(#rim)"', [path(body, SIL)]),
      `<g fill="url(#prism)" opacity=".9">${shards}</g>`,
      path(heart, '#140e20', 'stroke="url(#prism)" stroke-width="1.6" filter="url(#glow)"'), path(heart, '#1e1430', 'stroke="#ffffff" stroke-width=".5"'), stroke(facets, 0.4, '#d8b0ff'),
      ms, `<ellipse cx="${cx}" cy="${cy}" rx="32" ry="32" fill="none" stroke="#ffffff" stroke-width=".4" stroke-dasharray="1 3" opacity=".7"/>`,
      eye(cx - 6, cy - 20, 1.4, '#ffffff'), eye(cx + 6, cy - 20, 1.4, '#ffffff', -1),
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBRG 4: a hooded prism mage with a five-pronged gem staff, the other hand raised with a spark of light. */
export function wubrg4() {
  const R = rng(45004);
  const b = biped({ x: 96, ground: 128, h: 74, build: 1.05, robe: 1, armL: [0.8, -0.4, 1.4, -1.4], armR: [0.6, -0.2, 0.9, -1.0] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const top = ry - 26;
  const hoodD = smooth([[hx - u * 0.95, hy + u * 1.0], [hx - u * 1.05, hy - u * 0.1], [hx - u * 0.4, hy - u * 1.3, 0], [hx + u * 0.6, hy - u * 0.9], [hx + u * 1.0, hy], [hx + u * 0.9, hy + u * 1.0]]);
  const sleeves = [[b.elbows.L, b.hands.L, -1], [b.elbows.R, b.hands.R, 1]].map(([[ex, ey], [x, y], s]) => smooth([[ex - s * u * 0.3, ey - u * 0.3], [x - s * u * 0.1, y - u * 0.3], [x + s * u * 0.7, y + u * 0.8, 0], [ex + s * u * 0.7, ey + u * 0.7]])).join('');
  const prongs = [-2, -1, 0, 1, 2].map((k) => taper([[rx, top + 4, 2], [rx + k * 5, top - 6 - (2 - Math.abs(k)) * 3, 1]])).join('');
  const gems = 'WUBRG'.split('').map((c, i) => { const k = i - 2, x = rx + k * 5, y = top - 7 - (2 - Math.abs(k)) * 3; return `<path d="M${r1(x)} ${r1(y - 3)}l2.4 3 -2.4 3 -2.4 -3Z" fill="${MANA[c]}" stroke="${SIL}" stroke-width=".5"/>` + pool(`g${c}`, x, y, 7, MANA[c], 0.7); }).join('');
  const belt = `M${r1(hx - u * 0.9)} ${r1(b.waistY)}h${r1(u * 1.8)}v${r1(u * 0.3)}h${r1(-u * 1.8)}Z`;
  return svg(
    [skyOf('WUBRG'), rimFilter('rim', '#ffffff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', rx, top, 50, '#ffffff', 0.35),
      peaks(R, 124, 20, 44, 5, '#2a2040', 'opacity=".85"'),
      path('M-6 128H206V146H-6Z', '#1a1428'),
      shadow(96, 129, 30),
      g('filter="url(#rim)"', [fig(b), path(sleeves, SIL), path(hoodD, SIL), stroke(`M${r1(rx)} ${r1(128)}V${r1(top)}`, 2), path(prongs, SIL), grip(rx, ry, -90, u * 0.5, SIL, '#000')]),
      path(belt, '#8a7ac8'), gems,
      pool('spark', lx, ly - 6, 12, '#ffffff', 0.95), path(sparkle(lx, ly - 6, 4), '#ffffff'),
      eye(hx - u * 0.2, hy + u * 0.1, u * 0.1, '#ffffff'), eye(hx + u * 0.2, hy + u * 0.1, u * 0.1, '#ffffff', -1),
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBRG 5: a five-headed hydra on clawed forelegs, heads at different heights, jaws open, each lit by its own color. */
export function wubrg5() {
  const R = rng(45005);
  const cols = 'WUBRG';
  const heads = [[30, 72, 205], [62, 46, 245], [100, 40, 285], [138, 52, 310], [170, 76, 345]];
  const headD = 'M-4 4L-4 -4L4 -8L18 -8L28 -4L18 -1L28 3L16 6L4 8Z';
  const necks = heads.map(([x, y], i) => taper([[74 + i * 13, 106, 15], [(74 + i * 13 + x) / 2 + (i - 2) * 8 + (i % 2 ? 6 : -6), (106 + y) / 2 + (i % 2 ? -6 : 6), 11], [x, y, 8]]));
  const body = smooth([[50, 136], [56, 116], [78, 100], [122, 100], [144, 116], [150, 136]]);
  const fore = taper([[70, 116, 12], [60, 128, 8], [54, 136, 6]]) + 'M46 136h14l-2 -4h-10ZM46 136l-3 2M50 136l-1 3' + taper([[130, 116, 12], [140, 128, 8], [146, 136, 6]]) + 'M140 136h14l-2 -4h-10Z';
  const tail = taper([[146, 128, 8], [176, 132, 5], [196, 122, 1.4]]);
  return svg(
    [skyOf('WUBRG'), rimFilter('rim', '#ffffff', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 100, 70, 90, '#e8c8ff', 0.45),
      ...heads.map(([x, y], i) => pool(`hd${i}`, x, y, 22, MANA[cols[i]], 0.8)).join(''),
      path('M-6 134H206V146H-6Z', '#1a1428'),
      g('filter="url(#rim)"', [path(tail, SIL), ...necks.map((d) => path(d, SIL)), ...heads.map(([x, y, a]) => `<path d="${headD}" fill="${SIL}" transform="translate(${x} ${y}) rotate(${a})${a > 90 && a < 270 ? ' scale(1 -1)' : ''}"/>`), path(body, SIL), path(fore, SIL)]),
      ...heads.map(([x, y, a], i) => { const r = (a * Math.PI) / 180, f = a > 90 && a < 270 ? -1 : 1; return eye(x + 7 * Math.cos(r) + 4 * Math.sin(r) * f, y + 7 * Math.sin(r) - 4 * Math.cos(r) * f, 1, MANA[cols[i]]); }).join(''),
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBRG 6: a chromatic dragon perched on a crystal spire, its wings veined in five colors. */
export function wubrg6() {
  const R = rng(45006);
  const body = taper([[74, 100, 14], [90, 84, 16], [106, 68, 12], [116, 54, 9]]);
  const head = reptileHead(112, 48, 1.2, 1.6);
  const legs = taper([[82, 96, 8], [86, 108, 5], [92, 110, 3]]) + taper([[100, 76, 6], [108, 86, 4], [114, 86, 2]]);
  const tail = taper([[76, 102, 10], [56, 110, 6], [38, 104, 3], [32, 94, 1]]);
  const W = membraneWing(94, 76, 80, 50, -1);
  const spire = 'M66 146L76 110L84 116L90 104L100 146Z';
  return svg(
    [skyOf('WUBRG'), prism('WUBRG'), rimFilter('rim', '#ffffff', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('l', 150, 60, 60, '#ffe8f0', 0.6),
      path(spire, 'url(#prism)', 'opacity=".75"'), path(spire, 'none', `stroke="${SIL}" stroke-width=".6"`),
      g('filter="url(#rim)"', [path(W.skin, SIL), path(tail, SIL), path(body, SIL), path(legs, SIL), path(head, SIL), path('M118 42l-6 -12 10 8zM124 41l-2 -12 6 10z', SIL)]),
      stroke(W.bones, 1.1, 'url(#prism)'),
      eye(124, 44, 1, '#ffffff'),
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBRG 7: an avatar angel with wings of five colors above a sea of clouds. */
export function wubrg7() {
  const R = rng(45007);
  const b = biped({ x: 100, ground: 112, h: 74, build: 1.05, robe: 0.8, armL: [0.8, 0.2, 1.6, -0.6], armR: [0.8, 0.2, 1.6, -0.6] });
  const u = b.unit, [hx, hy] = b.head;
  const wingCols = 'WUBRG';
  const wings = [-1, 1].flatMap((d) => [0, 1, 2].map((k) => [d, k])).slice(0, 5).map(([d, k], i) => path(spreadWing(hx + d * u * 0.6, b.shoulderY + u * 0.4 + k * 10, 74 - k * 12, 50 - k * 16, d, 7), MANA[wingCols[i]], `opacity="${0.75 - k * 0.1}"`)).join('');
  return svg(
    [skyOf('WUBRG'), rimFilter('rim', '#ffffff', 0, -1), blur('soft', 1.4), blur('glow', 2)],
    [
      rect('url(#sky)'), pool('l', 100, 50, 90, '#ffffff', 0.4),
      `<circle cx="${r1(hx)}" cy="${r1(hy)}" r="${r1(u * 1.1)}" fill="none" stroke="#fff4c0" stroke-width="1.6"/>`,
      `<g filter="url(#glow)">${wings}</g>`, wings,
      g('filter="url(#rim)"', [fig(b)]),
      motes(hx, b.shoulderY + u * 1.4, 0.01, 'W', 0.1),
      ...[b.hands.L, b.hands.R].map(([x, y], i) => pool(`hh${i}`, x, y, 8, '#ffffff', 0.9)).join(''),
      eye(hx - u * 0.2, hy + u * 0.05, u * 0.09, '#ffffff'), eye(hx + u * 0.2, hy + u * 0.05, u * 0.09, '#ffffff', -1),
      path(cloud(30, 138, 40) + cloud(100, 142, 50) + cloud(170, 138, 40), '#f0e8ff', 'opacity=".85"'),
      specks(R, 20, 0, 0, 200, 110, '#ffffff', 0.2, 0.7, 0.7),
    ],
  );
}

/** WUBRG 8 and up: a colossal dragon-god coiled around the sky, five colors of light along its spine. */
export function wubrg8() {
  const R = rng(45008);
  const spine = 'M-10 120C30 140 70 130 90 100C110 70 70 40 100 24C126 10 152 30 150 58';
  const head = reptileHead(142, 58, 1.5, 1.8);
  const WL = membraneWing(92, 74, 92, 52, -1), WR = membraneWing(100, 66, 70, 62, -1);
  return svg(
    [skyOf('WUBRG'), prism('WUBRG'), rimFilter('rim', '#ffffff', 0, -1), blur('soft', 1.6), blur('glow', 2.6)],
    [
      rect('url(#sky)'), pool('l', 100, 60, 100, '#ffe8ff', 0.4),
      g('filter="url(#rim)"', [path(WL.skin + WR.skin, SIL), `<path d="${spine}" fill="none" stroke="${SIL}" stroke-width="20" stroke-linecap="round"/>`, path(head, SIL), path('M150 50l-6 -14 10 10zM158 48l-2 -14 6 12z', SIL)]),
      `<path d="${spine}" fill="none" stroke="url(#prism)" stroke-width="4" opacity=".85" filter="url(#glow)"/>`, `<path d="${spine}" fill="none" stroke="url(#prism)" stroke-width="1.4"/>`,
      stroke(WL.bones + WR.bones, 0.8, 'url(#prism)', 'opacity=".8"'),
      eye(156, 54, 1.4, '#ffffff'),
      g('', Array.from({ length: 34 }, (_, i) => path(`M${i * 6} 146v${r1(-between(R, 4, 12))}h4V146Z`, '#140e20'))),
      ...[[30, 140], [130, 140]].map(([x, y]) => `<g fill="${SIL}">${biped({ x, ground: y, h: 7 }).near}</g>`).join(''),
      specks(R, 30, 0, 0, 200, 120, '#ffffff', 0.2, 0.8, 0.7),
    ],
  );
}
