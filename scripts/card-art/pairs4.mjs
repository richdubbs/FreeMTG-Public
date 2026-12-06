// Two-color creatures, part 4: blue-red and blue-green.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, flame, moon, grip, sparkle, grass, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, upperClip, spreadWing } from './pairs1.mjs';
import { batWing, horns, membraneWing } from './pairs2.mjs';

const SIL = '#0b0a0c';
const pool = (id, cx, cy, r, color, op = 0.8) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
const fig = (b) => `<g fill="${SIL}">${b.far}${b.near}</g>`;
const stroke = (d, w, color = SIL, extra = '') => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
const skyUR = () => lin('sky', [[0, '#0a0e24'], [0.55, '#3a2a5a'], [1, '#d86a3a']]);
const skyUG = () => lin('sky', [[0, '#1e5a6a'], [0.55, '#7ab8a0'], [1, '#e8f4c8']]);
const bolt = (x0, y0, x1, y1, seed, n = 7, jag = 6) => { const R = rng(seed); let d = `M${r1(x0)} ${r1(y0)}`; for (let i = 1; i < n; i++) { const t = i / n; d += `L${r1(x0 + (x1 - x0) * t + between(R, -jag, jag))} ${r1(y0 + (y1 - y0) * t + between(R, -jag * 0.4, jag * 0.4))}`; } return d + `L${r1(x1)} ${r1(y1)}`; };
const zap = (d, w = 1.6) => stroke(d, w * 3, '#8ac8ff', 'opacity=".45" filter="url(#glow)"') + stroke(d, w, '#f4faff');
const waves = (R, y, fill, line) => { let d = ''; for (let i = 0; i < 12; i++) d += `M${r1(between(R, -4, 190))} ${r1(y + 3 + i * 3)}q4 -2 8 0`; return path(`M-6 ${y}H206V146H-6Z`, fill) + `<path d="${d}" fill="none" stroke="${line}" stroke-width=".7" opacity=".55"/>`; };
const gear = (cx, cy, r, teeth) => { let d = ''; for (let i = 0; i < teeth * 2; i++) { const a = (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.25; d += `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * rr)} ${r1(cy + Math.sin(a) * rr)}`; } return d + `ZM${r1(cx + r * 0.4)} ${r1(cy)}a${r1(r * 0.4)} ${r1(r * 0.4)} 0 1 0 ${r1(-r * 0.8)} 0a${r1(r * 0.4)} ${r1(r * 0.4)} 0 1 0 ${r1(r * 0.8)} 0Z`; };

/* ------------------------------------------------------------------ blue-red */

/** UR 1: a goblin tinkerer with a sparking wrench beside a smoking contraption. */
export function ur1() {
  const R = rng(19001);
  const b = biped({ x: 78, ground: 124, h: 44, build: 0.95, stance: 1.0, armL: [-0.6, 1.0, -0.8, 2.0], armR: [0.9, -0.2, 1.6, -0.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const ears = [-1, 1].map((s) => `M${r1(hx + s * u * 0.4)} ${r1(hy)}l${r1(s * 9)} ${r1(-5)}l${r1(-s * 6)} 6Z`).join('');
  const wrench = `M${r1(rx)} ${r1(ry)}L${r1(rx + 12)} ${r1(ry - 12)}`;
  const jaw = `M${r1(rx + 10)} ${r1(ry - 10)}l2 -6 4 2 -2 3 3 2 -3 3Z`;
  const machine = 'M112 124V96H150V124ZM150 104h10v-4h-10ZM118 96V80h8v16Z';
  return svg(
    [skyUR(), rimFilter('rim', '#ffc890', 0.5, -0.8), blur('soft', 1.4), blur('glow', 2), blur('smoke', 3)],
    [
      rect('url(#sky)'), pool('furn', 131, 112, 40, '#ff8a3a', 0.5),
      path('M-6 124H206V146H-6Z', '#140c14'),
      path(machine, '#1a1020'), path(gear(140, 92, 8, 8) + gear(158, 116, 6, 7), '#1a1020', 'fill-rule="evenodd"'), path('M120 112h20v6h-20Z', '#ff9a3a'),
      path('M122 80C118 66 128 58 122 44C132 54 126 66 132 76', '#c8c0d8', 'opacity=".5" filter="url(#smoke)"'),
      shadow(78, 125, 26),
      g('filter="url(#rim)"', [fig(b), path(ears, SIL), stroke(wrench, 2.2), path(jaw, SIL), grip(rx, ry, -45, u * 0.5, SIL, '#000')]),
      ...[[0, -8], [6, -4], [-4, -12], [8, -12]].map(([dx, dy], i) => zap(bolt(rx + 14, ry - 14, rx + 14 + dx * 2, ry - 14 + dy * 1.6, 1900 + i, 3, 2), 0.6)).join(''),
      eye(hx + u * 0.2, hy, u * 0.12, '#ffe04a'), eye(hx - u * 0.2, hy, u * 0.12, '#ffe04a', -1),
      specks(R, 20, 100, 60, 170, 120, '#ffb050', 0.3, 0.8),
    ],
  );
}

/** UR 2: a storm wizard on a sea cliff calling lightning down through a raised staff. */
export function ur2() {
  const R = rng(19002);
  const b = biped({ x: 64, ground: 96, h: 56, build: 0.95, robe: 1, armL: [-0.4, 1.2, -0.6, 2.2], armR: [0.6, -0.8, 0.8, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const hat = `M${r1(hx - u * 1.3)} ${r1(hy - u * 0.3)}H${r1(hx + u * 1.3)}L${r1(hx + u * 0.5)} ${r1(hy - u * 0.6)}L${r1(hx + u * 1.4)} ${r1(hy - u * 2.4)}L${r1(hx - u * 0.5)} ${r1(hy - u * 0.6)}Z`;
  const cape = smooth([[hx - u * 0.9, b.shoulderY], [hx - u * 3.0, b.hipY + u * 0.6], [hx - u * 3.4, b.hipY + u * 1.8, 0], [hx - u * 2.0, b.hipY + u * 1.4], [hx - u * 0.8, b.waistY]]);
  return svg(
    [skyUR(), rimFilter('rim', '#c8e0ff', 0.4, -0.9), blur('soft', 1.4), blur('glow', 2.5)],
    [
      rect('url(#sky)'), path(cloud(120, 18, 40) + cloud(180, 26, 30) + cloud(40, 10, 30), '#1a1430', 'opacity=".9"'),
      pool('flash', rx, 20, 60, '#a8d0ff', 0.5),
      waves(R, 112, '#141a3a', '#8ab0e8'),
      path('M-6 146V96H86L100 112L96 146Z', '#0e0a14'),
      g('filter="url(#rim)"', [path(cape, SIL), fig(b), path(hat, SIL), stroke(`M${r1(rx)} ${r1(ry + 30)}V${r1(ry - 10)}`, 1.8), grip(rx, ry, -90, u * 0.5, SIL, '#000')]),
      zap(bolt(rx, ry - 10, rx + 30, 4, 1902, 8, 7), 1.6), zap(bolt(rx + 16, 20, rx + 70, 112, 1903, 9, 8), 1.4),
      pool('tip', rx, ry - 10, 8, '#e8f4ff', 0.95),
      specks(R, 20, 0, 0, 200, 110, '#c8e0ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** UR 3: a brass automaton with a glowing furnace chest in a workshop of gears. */
export function ur3() {
  const R = rng(19003);
  const b = biped({ x: 100, ground: 130, h: 88, build: 1.5, stance: 1.0, armL: [-0.5, 1.3, -0.4, 2.4], armR: [0.6, 1.2, 1.1, 2.2] });
  const u = b.unit, [hx, hy] = b.head;
  const helm = `M${r1(hx - u * 0.75)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.4)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.75)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.6)}Z`;
  const pipes = [-1, 1].map((s) => `M${r1(hx + s * u * 1.0)} ${r1(b.shoulderY)}v${r1(-u * 1.6)}h${r1(s * u * 0.5)}v${r1(u * 1.6)}Z`).join('');
  const furnace = `M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 0.7)}h${r1(u * 1.2)}v${r1(u * 1.1)}h${r1(-u * 1.2)}Z`;
  const rivets = [-1, 1].flatMap((s) => [0.4, 1.2, 2.0].map((k) => `<circle cx="${r1(hx + s * u * 1.05)}" cy="${r1(b.shoulderY + k * u)}" r=".7"/>`)).join('');
  return svg(
    [skyUR(), rimFilter('rim', '#ffc890', 0, -1), blur('soft', 1.4), blur('steam', 3)],
    [
      rect('#140e1a'), path(gear(36, 40, 22, 12) + gear(170, 56, 18, 10) + gear(150, 18, 10, 8), '#2a1e2a', 'fill-rule="evenodd"'),
      pool('f', hx, b.shoulderY + u * 1.2, 46, '#ff8a2a', 0.55),
      path('M-6 130H206V146H-6Z', '#1e1420'),
      shadow(100, 131, 40),
      g('filter="url(#rim)"', [path(pipes, SIL), fig(b), path(helm, SIL)]),
      path(furnace, '#ffb040'), path(`M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 1.0)}h${r1(u * 1.2)}M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 1.4)}h${r1(u * 1.2)}`, 'none', `stroke="${SIL}" stroke-width="1"`),
      `<g fill="#e8b060">${rivets}</g>`, path(`M${r1(hx - u * 0.45)} ${r1(hy)}h${r1(u * 0.9)}`, 'none', 'stroke="#ffd070" stroke-width="1.4"'),
      ...[-1, 1].map((s) => path(`M${r1(hx + s * u * 1.25)} ${r1(b.shoulderY - u * 1.7)}c${r1(s * 2)} -6 ${r1(-s * 4)} -10 ${r1(s * 1)} -16`, 'none', 'stroke="#e8e0f0" stroke-width="2.4" opacity=".45" filter="url(#steam)"')).join(''),
      specks(R, 20, 40, 60, 160, 130, '#ffb050', 0.3, 0.8),
    ],
  );
}

/** UR 4: a turbaned storm djinn on a whirlwind tail, a ball of lightning between its open hands. */
export function ur4() {
  const R = rng(19004);
  const b = biped({ x: 100, ground: 124, h: 80, build: 1.4, armL: [1.5, 1.0, 0.6, 0.3], armR: [1.5, 1.0, 0.6, 0.3] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const chest = smooth([[hx - u * 1.6, b.shoulderY], [hx + u * 1.6, b.shoulderY], [hx + u * 0.9, b.waistY], [hx - u * 0.9, b.waistY]]);
  const tail = taper([[hx, b.waistY, u * 1.8], [hx + u * 1.2, b.hipY + u * 1.2, u * 1.2], [hx - u * 0.6, b.hipY + u * 2.4, u * 0.7], [hx + u * 0.8, b.hipY + u * 3.4, u * 0.3], [hx + u * 0.2, b.hipY + u * 4.2, 0.4]]);
  const turban = smooth([[hx - u * 0.85, hy + u * 0.1], [hx - u * 1.0, hy - u * 0.6], [hx - u * 0.4, hy - u * 1.2], [hx + u * 0.4, hy - u * 1.2], [hx + u * 1.0, hy - u * 0.6], [hx + u * 0.85, hy + u * 0.1]]);
  const plume = `M${r1(hx + u * 0.2)} ${r1(hy - u * 1.1)}q${r1(u * 0.6)} ${r1(-u * 1.0)} ${r1(u * 1.6)} ${r1(-u * 1.0)}q${r1(-u * 0.8)} ${r1(u * 0.3)} ${r1(-u * 1.1)} ${r1(u * 1.2)}Z`;
  const fingers = [[lx, ly, 1], [rx, ry, -1]].map(([x, y, s]) => [-1, 0, 1].map((k) => `M${r1(x)} ${r1(y)}l${r1(s * 3)} ${r1(k * 1.6 - 1)}`).join('')).join('');
  const bx = hx, by = (ly + ry) / 2 - 2;
  return svg(
    [skyUR(), rimFilter('rim', '#a8d0ff', 0, -1), blur('soft', 1.4), blur('glow', 2.5), blur('dust', 4)],
    [
      rect('url(#sky)'), path(cloud(40, 20, 34) + cloud(170, 16, 36), '#1a1430', 'opacity=".9"'),
      waves(R, 126, '#141a3a', '#8ab0e8'),
      ...[0, 1, 2, 3].map((k) => `<ellipse cx="${r1(hx + u * 0.2)}" cy="${r1(b.hipY + u * (0.8 + k * 1.0))}" rx="${r1(u * (2.6 - k * 0.5))}" ry="${r1(u * 0.35)}" fill="none" stroke="#c8d8f0" stroke-width="1.2" opacity=".45" filter="url(#dust)"/>`).join(''),
      g('filter="url(#rim)"', [`<clipPath id="djc"><rect x="-10" y="-10" width="220" height="${r1(b.waistY + 2)}"/></clipPath><g clip-path="url(#djc)">${fig(b)}</g>`, path(chest, SIL), path(tail, SIL), path(turban + plume, SIL), stroke(fingers, 1.2)]),
      stroke(`M${r1(hx - u * 0.9)} ${r1(b.waistY - u * 0.2)}H${r1(hx + u * 0.9)}`, 1.4, '#e8c060'), circ(hx, hy - u * 0.75, 1.4, '#8ad8ff'),
      pool('ball', bx, by, 14, '#e8f4ff', 0.95), circ(bx, by, 3.4, '#ffffff'),
      zap(bolt(lx + 3, ly, bx - 3, by, 1904, 4, 3), 0.9), zap(bolt(rx - 3, ry, bx + 3, by, 1905, 4, 3), 0.9), zap(bolt(bx, by, bx + 8, by - 10, 1916, 3, 3), 0.6),
      eye(hx - u * 0.22, hy, u * 0.12, '#bfe8ff'), eye(hx + u * 0.22, hy, u * 0.12, '#bfe8ff', -1),
      specks(R, 20, 0, 0, 200, 120, '#c8e0ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** UR 5: a crested sea serpent rising from a storm-lit sea. */
export function ur5() {
  const R = rng(19005);
  const humps = [[40, 64], [92, 60]].map(([x, w]) => `M${x} 112C${x + 4} ${112 - w * 0.5} ${x + w * 0.45} ${112 - w * 0.5} ${x + w * 0.5} 112Z`).join('');
  const neck = taper([[140, 114, 18], [146, 90, 14], [140, 66, 11], [150, 48, 9]]);
  const head = smooth([[142, 42], [152, 38], [166, 42], [178, 48, 0], [166, 50], [174, 56, 0], [158, 56], [146, 54]]);
  let crest = 'M136 100';
  for (let i = 0; i < 9; i++) { const t = i / 8, x = 132 + t * 12 - Math.sin(t * 3) * 6, y = 100 - t * 58; crest += `L${r1(x - 7)} ${r1(y - 2)}L${r1(x - 1)} ${r1(y - 5)}`; }
  crest += 'L146 40L144 100Z';
  return svg(
    [lin('sky', [[0, '#06081a'], [0.55, '#2a2050'], [1, '#6a3a5a']]), rimFilter('rim', '#a8d0ff', 0.4, -0.9), blur('soft', 1.4), blur('glow', 2.5)],
    [
      rect('url(#sky)'), path(cloud(60, 14, 44) + cloud(170, 10, 40), '#141028', 'opacity=".95"'),
      pool('fl', 70, 30, 60, '#c8a0ff', 0.4),
      zap(bolt(70, 10, 52, 112, 1906, 9, 8), 1.6), zap(bolt(110, 12, 120, 70, 1907, 6, 6), 0.9),
      g('filter="url(#rim)"', [path(humps, SIL), path(crest, SIL), path(neck, SIL), path(head, SIL)]),
      path('M160 50l1.5 2.5 1.5-2.5M166 50l1.5 2.5 1.5-2.5', 'none', 'stroke="#e8f4ff" stroke-width=".5"'),
      eye(156, 44, 1, '#ffd04a'),
      waves(R, 112, '#0e1230', '#8ab0e8'), path('M36 112q6 -6 12 0M88 112q6 -6 12 0M132 112q8 -8 18 0', 'none', 'stroke="#c8e0ff" stroke-width="1" opacity=".8"'),
      specks(R, 30, 0, 0, 200, 110, '#c8e0ff', 0.2, 0.7, 0.6),
    ],
  );
}

/** UR 6: a storm giant winding up to hurl a lightning bolt, ships tiny at its feet. */
export function ur6() {
  const R = rng(19006);
  const b = biped({ x: 92, ground: 136, h: 112, build: 1.5, stance: 1.4, armL: [1.4, -0.3, 2.6, -0.6], armR: [1.3, -1.0, 0.7, -2.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const beard = `M${r1(hx - u * 0.55)} ${r1(hy + u * 0.2)}L${r1(hx - u * 0.3)} ${r1(hy + u * 1.4)}L${r1(hx)} ${r1(hy + u * 1.9)}L${r1(hx + u * 0.3)} ${r1(hy + u * 1.4)}L${r1(hx + u * 0.55)} ${r1(hy + u * 0.2)}Z`;
  const mane = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.9 + (i / 8) * 1.2), r = u * (1.1 + (i % 2) * 0.5); return `M${r1(hx + Math.cos(a) * u * 0.4)} ${r1(hy + Math.sin(a) * u * 0.4)}L${r1(hx + Math.cos(a + 0.18) * r)} ${r1(hy + Math.sin(a + 0.18) * r)}L${r1(hx + Math.cos(a - 0.1) * u * 0.6)} ${r1(hy + Math.sin(a - 0.1) * u * 0.6)}Z`; }).join('');
  const boltShape = `M${r1(rx - 2)} ${r1(ry + 6)}l4 -10 -3 0 6 -14 -2 10 3 0Z`;
  const ship = (x, s) => `M${x} 134l${2 * s} ${3 * s}h${12 * s}l${2 * s} ${-3 * s}ZM${x + 8 * s} 134v${-10 * s}l${5 * s} ${8 * s}Z`;
  return svg(
    [skyUR(), rimFilter('rim', '#c8e0ff', 0.6, -0.8), blur('soft', 1.4), blur('glow', 2.5)],
    [
      rect('url(#sky)'), path(cloud(60, 10, 50) + cloud(170, 14, 40), '#1a1430', 'opacity=".9"'),
      pool('fl', rx, ry, 50, '#a8d0ff', 0.6),
      waves(R, 122, '#141a3a', '#8ab0e8'), path(ship(150, 0.8) + ship(172, 0.6) + ship(20, 0.7), '#0e0a14'),
      g('filter="url(#rim)"', [fig(b), path(beard + mane, SIL)]),
      path(boltShape, '#f4faff'), zap(boltShape, 0.6), zap(bolt(rx + 4, ry - 18, rx + 30, -4, 1909, 6, 6), 0.9),
      eye(hx - u * 0.2, hy, u * 0.1, '#bfe8ff'), eye(hx + u * 0.2, hy, u * 0.1, '#bfe8ff', -1),
      path('M60 130q16 -6 30 0M110 130q16 -6 30 0', 'none', 'stroke="#c8e0ff" stroke-width="1" opacity=".8"'),
      specks(R, 20, 0, 0, 200, 110, '#c8e0ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** UR 7: a storm dragon flying through a thunderhead, lightning along its wings. */
export function ur7() {
  const R = rng(19007);
  const body = taper([[40, 100, 4], [64, 92, 12], [92, 86, 20], [118, 84, 18], [136, 76, 13], [146, 66, 11]]);
  const head = smooth([[140, 62], [150, 54], [164, 54], [184, 60, 0], [170, 64], [184, 70, 0], [166, 72], [150, 72]]);
  const teeth = 'M168 64l1.4 3 1.4-3M174 63.5l1.4 3 1.4-3M170 70l1.4 -3 1.4 3';
  const hornsD = 'M150 56L136 44L152 52ZM156 54L146 40L160 52Z';
  const leg = (x, y, s) => taper([[x, y, 9 * s], [x + 8 * s, y + 12 * s, 6 * s], [x + 2 * s, y + 20 * s, 3.4 * s], [x + 8 * s, y + 24 * s, 2.4 * s]]) + `M${r1(x + 7 * s)} ${r1(y + 24 * s)}l5 1 -4 2zM${r1(x + 7 * s)} ${r1(y + 23 * s)}l4 -2 -1 3z`;
  const tail = taper([[44, 98, 5], [22, 108, 3], [8, 100, 1]]) + 'M8 100l-6 -4 2 8z';
  const far = membraneWing(100, 84, 70, 40, -1), near = membraneWing(116, 82, 86, 50, -1);
  return svg(
    [skyUR(), rimFilter('rim', '#c8e0ff', 0.4, -0.9), blur('soft', 1.4), blur('glow', 2.5)],
    [
      rect('url(#sky)'), path(cloud(100, 132, 70) + cloud(20, 136, 40) + cloud(186, 134, 40), '#2a2048', 'opacity=".9"'),
      pool('fl', 120, 40, 70, '#a8b0ff', 0.4),
      g('filter="url(#rim)"', [path(far.skin, SIL), path(tail, SIL), path(body, SIL), solid(leg(108, 92, 1) + leg(78, 94, 0.9)), path(head, SIL), path(hornsD, SIL), path(near.skin, SIL)]),
      stroke(near.bones + far.bones, 0.6, '#8ab0e8', 'opacity=".6"'),
      path(teeth, 'none', 'stroke="#e8f4ff" stroke-width=".5"'),
      zap(bolt(114, 82, 40, 26, 1910, 7, 4), 0.8), zap(bolt(70, 20, 60, 6, 1911, 4, 4), 0.8), zap(bolt(184, 66, 200, 90, 1912, 4, 3), 1.2),
      eye(160, 60, 1, '#e8f4ff'),
      specks(R, 20, 0, 0, 200, 110, '#c8e0ff', 0.2, 0.7, 0.7),
    ],
  );
}

/** UR 8 and up: a colossal thunder titan rising from the storm clouds above a coastal city. */
export function ur8() {
  const R = rng(19008);
  const b = biped({ x: 100, ground: 200, h: 200, build: 1.5, armL: [0.9, -1.0, 1.8, -2.2], armR: [0.9, -1.0, 1.8, -2.2] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const crown = Array.from({ length: 7 }, (_, i) => { const a = Math.PI + ((i + 0.5) / 7) * Math.PI; return `M${r1(hx + Math.cos(a) * u * 0.5)} ${r1(hy + Math.sin(a) * u * 0.5)}l${r1(Math.cos(a) * u * 0.9)} ${r1(Math.sin(a) * u * 0.9)}l${r1(-Math.sin(a) * 1.4)} ${r1(Math.cos(a) * 1.4)}Z`; }).join('');
  let city = '';
  for (let i = 0; i < 22; i++) { const x = i * 9.5, h = between(R, 4, 12); city += `M${r1(x)} 146V${r1(146 - h)}h7V146Z`; }
  return svg(
    [skyUR(), rimFilter('rim', '#c8e0ff', 0, -1), blur('soft', 1.6), blur('glow', 2.5)],
    [
      rect('url(#sky)'), pool('fl', 100, 30, 100, '#a8b0ff', 0.45),
      g('filter="url(#rim)"', [fig(b), path(crown, SIL)]),
      path(cloud(30, 118, 50) + cloud(100, 124, 60) + cloud(170, 118, 50), '#2a2048'),
      zap(bolt(lx, ly, 20, 140, 1913, 9, 8), 1.5), zap(bolt(rx, ry, 180, 140, 1914, 9, 8), 1.5), zap(bolt(lx, ly, rx, ry, 1915, 8, 6), 0.9),
      eye(hx - u * 0.2, hy, u * 0.09, '#e8f4ff'), eye(hx + u * 0.2, hy, u * 0.09, '#e8f4ff', -1),
      path(city, '#0e0a14'), ...[20, 70, 120, 170].map((x) => path(`M${x} 140h2v2h-2z`, '#ffd070')).join(''),
      specks(R, 20, 0, 0, 200, 110, '#c8e0ff', 0.2, 0.7, 0.7),
    ],
  );
}

/* ------------------------------------------------------------------ blue-green */

/** UG 1: a frog crouched on a lily pad, head tipped up toward a firefly at dusk. */
export function ug1() {
  const R = rng(20001);
  const body = smooth([[84, 108], [86, 96], [98, 88], [114, 86], [124, 90], [128, 100], [120, 108], [100, 110]]);
  const head = smooth([[116, 92], [120, 80], [130, 70], [142, 64], [152, 66], [150, 76], [140, 86], [128, 92]]);
  const eyes = 'M124 76a5 5 0 1 1 9 -4ZM135 68a4.4 4.4 0 1 1 8.6 -2Z';
  const thigh = taper([[92, 98, 16], [110, 106, 9]]);
  const shin = taper([[110, 106, 8], [82, 110, 5]]);
  const foot = taper([[82, 110, 4], [102, 113, 2.4]]) + 'M100 110l7 -2 -2 3 4 1 -4 1 3 2 -8 -1Z';
  const fore = taper([[120, 98, 5], [124, 110, 3]]) + 'M124 110l-4 2 2 0 0 2 2 -2 2 2 0 -2 3 0Z';
  return svg(
    [lin('sky', [[0, '#14304a'], [0.55, '#4a7a7a'], [1, '#c8d8a0']]), rimFilter('rim', '#e8ffd0', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), moon(40, 26, 8, '#fff8e0', 2),
      path(smooth([[-10, 80], [30, 70], [80, 78], [140, 72], [210, 80], [210, 100], [-10, 100]]), '#1e3a2a', 'opacity=".8"'),
      path('M-6 104H206V146H-6Z', '#123040'), path('M10 118q10 -2 20 0M150 124q10 -2 20 0M60 132q14 -2 28 0', 'none', 'stroke="#8ac8c8" stroke-width=".7" opacity=".6"'),
      `<path d="M62 114a46 8 0 1 0 92 0a46 8 0 1 0 -92 0ZM106 114l18 -6 4 6Z" fill="#2a5a2a" fill-rule="evenodd"/>`,
      path('M30 104c2 -18 -2 -30 4 -44M36 104c-2 -14 4 -24 2 -36M176 104c-2 -16 2 -26 -2 -40', 'none', 'stroke="#1e3a2a" stroke-width="1.6"'), path('M30 60c-3 -6 3 -10 4 -4c1 -6 6 -2 4 4z', '#1e3a2a'),
      g('filter="url(#rim)"', [path(body, SIL), path(thigh, SIL), path(shin, SIL), path(foot, SIL), path(head, SIL), path(eyes, SIL), path(fore, SIL)]),
      path('M132 88Q144 82 152 72', 'none', 'stroke="#c8e8a0" stroke-width=".8"'),
      eye(129, 73, 0.9, '#ffe04a'), eye(139, 67, 0.8, '#ffe04a'),
      pool('ff', 166, 48, 12, '#e8ff8a', 0.95), circ(166, 48, 1.4, '#ffffd0'),
      specks(R, 20, 0, 40, 200, 100, '#e8ff8a', 0.3, 0.9, 0.7),
    ],
  );
}

/** UG 2: a giant crab raising its claws on a tide-pool rock. */
export function ug2() {
  const R = rng(20002);
  const shell = smooth([[70, 96], [78, 84], [100, 78], [122, 84], [130, 96], [120, 104], [100, 106], [80, 104]]);
  const claw = (s) => { const x = 100 + s * 34, y = 60; return taper([[100 + s * 22, 88, 6], [100 + s * 32, 76, 5], [x, y + 6, 6]]) + `M${r1(x - s * 2)} ${r1(y + 10)}C${r1(x - s * 6)} ${r1(y - 6)} ${r1(x + s * 6)} ${r1(y - 12)} ${r1(x + s * 10)} ${r1(y - 4)}L${r1(x + s * 2)} ${r1(y + 2)}L${r1(x + s * 10)} ${r1(y + 6)}C${r1(x + s * 8)} ${r1(y + 14)} ${r1(x)} ${r1(y + 14)} ${r1(x - s * 2)} ${r1(y + 10)}Z`; };
  const legs = [-1, 1].flatMap((s) => [0, 1, 2].map((k) => taper([[100 + s * (24 - k * 4), 98 + k * 2, 3.4], [100 + s * (38 - k * 2), 92 + k * 4, 2.4], [100 + s * (46 - k * 2), 112, 1.2]]))).join('');
  const stalks = 'M94 80l-2 -8M106 80l2 -8';
  return svg(
    [skyUG(), rimFilter('rim', '#fff8d8', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 40, 40, 60, '#fff8d8', 0.9),
      path('M-6 104H206V146H-6Z', '#2a6a7a'), path('M10 120q10 -2 20 0M150 126q10 -2 20 0', 'none', 'stroke="#e8f8f0" stroke-width=".7" opacity=".6"'),
      path(smooth([[44, 146], [52, 116], [80, 108, 0], [124, 108, 0], [150, 118], [158, 146]]), '#24302a'),
      g('filter="url(#rim)"', [path(legs, SIL), path(shell, SIL), path(claw(-1) + claw(1), SIL), stroke(stalks, 1.6)]),
      circ(92, 72, 1.6, '#ffe04a'), circ(108, 72, 1.6, '#ffe04a'),
      path('M150 112c4 -10 2 -18 8 -26M158 112c-2 -8 4 -14 2 -22', 'none', 'stroke="#2a5a3a" stroke-width="2"'),
      specks(R, 16, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** UG 3: a moss-backed turtle crawling out of a reedy lake. */
export function ug3() {
  const R = rng(20003);
  const shell = smooth([[52, 108, 0], [58, 84], [80, 70], [110, 68], [134, 78], [144, 96], [146, 108, 0]]);
  const head = taper([[140, 98, 12], [156, 92, 10], [166, 92, 9]]) + smooth([[160, 86], [170, 86], [176, 92], [172, 98], [162, 98]]);
  const legs = [taper([[128, 104, 11], [140, 116, 8], [146, 118, 6]]), taper([[64, 104, 11], [56, 116, 8], [50, 118, 6]]), taper([[112, 106, 9], [116, 118, 6]]), taper([[80, 106, 9], [76, 118, 6]])];
  const plates = 'M70 98Q78 80 96 74M96 74Q118 76 128 92M84 104L92 84H112L120 104M92 84Q100 72 112 84';
  const moss = Array.from({ length: 12 }, (_, i) => { const t = i / 11, x = 60 + t * 80, y = 104 - Math.sin(t * Math.PI) * 36; return `M${r1(x)} ${r1(y)}l-1 -5M${r1(x + 2)} ${r1(y)}l1 -6M${r1(x + 4)} ${r1(y)}l2 -4`; }).join('');
  return svg(
    [skyUG(), rimFilter('rim', '#fff8d8', 0.5, -0.8), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 160, 40, 60, '#fff8d8', 0.9),
      ridge(R, 96, 3, 4, '#3a6a4a', 'opacity=".8"'),
      path('M-6 116H206V146H-6Z', '#2a5a6a'), path('M-6 118H90L84 146H-6Z', '#3a4a2a'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(shell, SIL), solid(head), stroke(moss, 1, SIL)]),
      path(plates, 'none', 'stroke="#c8e0a0" stroke-width=".7" opacity=".6"'),
      eye(168, 90, 0.9, '#ffe04a'),
      ...[10, 18, 26, 180, 188].map((x) => path(`M${x} 120c-2 -14 2 -26 0 -40`, 'none', 'stroke="#1e3a2a" stroke-width="1.6"')).join(''),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** UG 4: a crocodile lurking among mangrove roots, half out of the water. */
export function ug4() {
  const R = rng(20004);
  const body = smooth([[20, 106], [40, 98], [80, 94], [118, 94], [140, 96], [162, 98], [184, 102], [190, 106], [180, 108], [150, 108], [100, 110], [40, 110]]);
  const head = smooth([[136, 96], [150, 92], [170, 94], [190, 98, 0], [184, 104], [150, 104]]);
  const bumps = 'M146 93a3 3 0 1 1 6 0ZM156 93a2 2 0 1 1 4 0Z';
  let scutes = '';
  for (let i = 0; i < 14; i++) { const x = 30 + i * 8; scutes += `M${x} ${r1(98 - (i > 2 && i < 12 ? 2 : 0))}l2 -4 2 4z`; }
  const legs = taper([[118, 104, 7], [126, 112, 5], [132, 112, 3]]) + taper([[60, 104, 8], [50, 112, 5], [44, 112, 3]]);
  let roots = '';
  for (let i = 0; i < 6; i++) { const x = 160 + i * 8; roots += `M${x} 30C${x - 6} 70 ${x + 4} 90 ${x - 10} 120`; }
  return svg(
    [lin('sky', [[0, '#1a3a3a'], [0.55, '#5a8a6a'], [1, '#d8e0a0']]), rimFilter('rim', '#f0ffd0', 0.4, -0.9), blur('soft', 1.4)],
    [
      rect('url(#sky)'), pool('sun', 70, 60, 60, '#fff8d8', 0.8),
      path('M140 0H206V40Q170 50 140 30Z', '#14241a'), path(roots, 'none', 'stroke="#14241a" stroke-width="3"'), path('M0 0H40V20Q20 40 0 30Z', '#14241a'), path('M10 30C14 60 6 90 12 120M24 26C20 60 28 90 22 120', 'none', 'stroke="#14241a" stroke-width="3"'),
      g('filter="url(#rim)"', [path(legs, SIL), path(body, SIL), path(head, SIL), path(bumps + scutes, SIL)]),
      path('M-6 106H206V146H-6Z', '#1a3a3a', 'opacity=".9"'), path('M20 106q10 -2 20 0M140 106q20 -3 50 0M60 116q14 -2 28 0', 'none', 'stroke="#c8e8c0" stroke-width=".8" opacity=".6"'),
      eye(149, 92, 0.9, '#ffe04a'),
      specks(R, 16, 0, 0, 200, 100, '#f0ffd0', 0.3, 0.8, 0.8),
    ],
  );
}

/** UG 5: a stag with antlers of glowing coral wading through a misty lake. */
export function ug5() {
  const R = rng(20005);
  const body = smooth([[64, 84], [74, 76], [104, 74], [124, 74], [134, 80], [134, 94], [124, 100], [90, 100], [70, 98]]);
  const neck = taper([[126, 82, 16], [138, 64, 10]]);
  const head = smooth([[134, 60], [142, 54], [148, 58], [160, 66, 0], [158, 70], [146, 70], [136, 66]]);
  const ears = 'M138 56l-6 -6 8 3zM144 54l2 -7 2 7z';
  const legs = [taper([[126, 94, 7], [128, 110, 4.5], [127, 122, 3.6]]), taper([[118, 94, 7], [114, 110, 4.5], [116, 122, 3.6]]), taper([[72, 92, 10], [80, 106, 5], [72, 114, 3.6], [74, 122, 3.2]]), taper([[82, 94, 9], [90, 106, 5], [84, 114, 3.6], [88, 122, 3.2]])];
  const ant = (s, seed) => { const Rr = rng(seed); let d = ''; const tine = (x, y, a, len, w, depth) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; d += taper([[x, y, w], [x2, y2, w * 0.4]]); if (depth > 0) { tine(x2, y2, a - 0.5 + between(Rr, -0.1, 0.1), len * 0.7, w * 0.6, depth - 1); tine(x2, y2, a + 0.45 + between(Rr, -0.1, 0.1), len * 0.65, w * 0.6, depth - 1); } }; tine(142 + s * 2, 55, -Math.PI / 2 + s * 0.5, 10, 3, 3); return d; };
  return svg(
    [skyUG(), rimFilter('rim', '#fff8d8', 0.4, -0.9), blur('soft', 1.4), blur('mist', 4)],
    [
      rect('url(#sky)'), pool('sun', 60, 40, 70, '#fff8d8', 0.9),
      g('', Array.from({ length: 14 }, (_, i) => pine(i * 15 + between(R, -3, 3), 106, between(R, 16, 28), '#3a6a5a'))),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, SIL)), path(body, SIL), path(neck, SIL), path(head, SIL), path(ears, SIL)]),
      path(ant(-1, 20051) + ant(1, 20052), '#ff9a8a'), pool('ant', 142, 30, 26, '#ffb0a0', 0.45),
      eye(148, 61, 0.8, '#ffe04a'),
      path('M-6 112H206V146H-6Z', '#2a5a6a', 'opacity=".92"'), path('M60 112q16 -3 32 0M110 112q14 -3 28 0', 'none', 'stroke="#e8f8f0" stroke-width=".8" opacity=".8"'),
      path(smooth([[-10, 110], [40, 104], [100, 108], [160, 102], [210, 108], [210, 118], [-10, 118]]), '#e8f4f0', 'opacity=".45" filter="url(#mist)"'),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** UG 6: a giant octopus coiled around the mast of a sunken shipwreck in a green lagoon. */
export function ug6() {
  const R = rng(20006);
  const mantle = smooth([[86, 70], [82, 46], [94, 26], [112, 24], [124, 38], [124, 62], [116, 76], [100, 80]]);
  const curl = (pts, tip) => { const [x, y] = pts[pts.length - 1]; return taper([...pts.map(([px, py], i) => [px, py, 12 - i * (11 / pts.length)]), [x + tip[0], y + tip[1], 0.8]]) + `M${r1(x + tip[0])} ${r1(y + tip[1])}a3 3 0 1 ${tip[2]} 4 3`; };
  const arms = [
    [[96, 76], [70, 86], [50, 80], [40, 64]], [[100, 78], [78, 100], [56, 108], [42, 102]], [[104, 80], [96, 110], [82, 126], [66, 128]],
    [[108, 80], [114, 108], [108, 126], [118, 134]], [[112, 78], [134, 98], [148, 104], [160, 96]], [[116, 76], [140, 78], [150, 64], [144, 52]],
    [[114, 72], [136, 56], [142, 40], [136, 30]], [[90, 72], [66, 60], [56, 44], [62, 32]],
  ].map((p, i) => curl(p, [i % 2 ? 4 : -4, -5, i % 2 ? 1 : 0]));
  const suckers = Array.from({ length: 24 }, (_, i) => circ(between(R, 50, 160), between(R, 80, 130), 0.8, '#c8f0e0', 'opacity=".6"')).join('');
  const mast = 'M146 146L134 14h4L150 146Z';
  return svg(
    [lin('sky', [[0, '#0a2a2a'], [0.55, '#1e5a4a'], [1, '#6aa88a']]), rimFilter('rim', '#d0fff0', 0, -1), blur('soft', 1.4), blur('shaft', 6)],
    [
      rect('url(#sky)'), ...[[40, 10], [90, 8], [150, 12]].map(([x, w]) => path(`M${x} -2h${w}l-30 150h-${w}Z`, '#d0fff0', 'opacity=".12" filter="url(#shaft)"')).join(''),
      path(mast, '#14281e'), path('M120 40H158M126 70H154', 'none', 'stroke="#14281e" stroke-width="3"'), path('M154 44L176 52L172 80L154 74Z', '#1e3a2e', 'opacity=".8"'),
      path('M20 146L36 118H184L196 146ZM50 118V108M80 118V106M110 118V108M150 118V106', '#14281e', 'stroke="#14281e" stroke-width="2"'),
      g('filter="url(#rim)"', [...arms.map((d) => solid(d)), path(mantle, SIL), path('M122 54q6 2 6 8', 'none', `stroke="${SIL}" stroke-width="3"`)]),
      suckers,
      eye(98, 58, 1.4, '#ffe04a'), eye(114, 58, 1.4, '#ffe04a', -1),
      ...Array.from({ length: 10 }, () => `<circle cx="${r1(between(R, 20, 180))}" cy="${r1(between(R, 10, 120))}" r="${r1(between(R, 0.6, 1.6))}" fill="none" stroke="#d0fff0" stroke-width=".5" opacity=".7"/>`).join(''),
      specks(R, 24, 0, 0, 200, 140, '#d0fff0', 0.3, 0.8, 0.5),
    ],
  );
}

/** UG 7: a whale breaching between forested fjord cliffs. */
export function ug7() {
  const R = rng(20007);
  const whale = smooth([[70, 120], [74, 92], [86, 64], [104, 44], [122, 34], [136, 32], [142, 38], [134, 52], [120, 72], [106, 96], [96, 120]]);
  const fin = taper([[112, 70, 7], [128, 80, 4], [138, 92, 1]]);
  const jaw = 'M130 40q-10 10 -20 18';
  return svg(
    [skyUG(), rimFilter('rim', '#fff8d8', 0.4, -0.9), blur('soft', 1.4), blur('spray', 2.5)],
    [
      rect('url(#sky)'), pool('sun', 100, 40, 70, '#fff8d8', 0.9),
      path('M-6 146V40L20 30L40 60L54 146ZM206 146V30L180 40L166 70L156 146Z', '#1e3a34'),
      g('', [...Array.from({ length: 6 }, (_, i) => pine(4 + i * 7, 40 + i * 2, 12, '#1e3a34')), ...Array.from({ length: 6 }, (_, i) => pine(170 + i * 6, 40 - i, 12, '#1e3a34'))]),
      path('M-6 118H206V146H-6Z', '#2a5a6a'),
      g('filter="url(#rim)"', [path(whale, SIL), path(fin, SIL)]),
      stroke(jaw, 0.8, '#c8e8e8'), eye(126, 44, 0.9, '#ffe04a'),
      ...[[60, 120, 14], [100, 116, 16], [80, 112, 10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.5}" fill="#ffffff" opacity=".75" filter="url(#spray)"/>`).join(''),
      ...Array.from({ length: 14 }, () => circ(between(R, 60, 120), between(R, 96, 118), between(R, 0.8, 2), '#ffffff', 'opacity=".85"')).join(''),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}

/** UG 8 and up: a colossal turtle swimming with a forested island and waterfall on its back. */
export function ug8() {
  const R = rng(20008);
  const shell = smooth([[20, 110, 0], [26, 86], [56, 66], [100, 60], [144, 66], [172, 86], [178, 110, 0]]);
  const head = taper([[170, 100, 14], [188, 94, 12]]) + smooth([[182, 86], [196, 88], [204, 96], [196, 104], [184, 102]]);
  const flipper = smooth([[150, 104], [176, 112], [196, 128, 0], [170, 122], [146, 112]]);
  const island = 'M40 70L56 52L72 56L86 38L104 44L118 36L134 50L150 56L160 70Z';
  const trees = Array.from({ length: 12 }, (_, i) => pine(46 + i * 9.5, 64 - Math.sin((i / 11) * Math.PI) * 18, between(R, 12, 20), '#1e3a2a')).join('');
  return svg(
    [skyUG(), rimFilter('rim', '#fff8d8', 0.4, -0.9), blur('soft', 1.4), blur('spray', 2.5)],
    [
      rect('url(#sky)'), pool('sun', 40, 30, 60, '#fff8d8', 0.9), path(cloud(150, 20, 22), '#ffffff', 'opacity=".8"'),
      g('filter="url(#rim)"', [path(shell, SIL), solid(head), path(flipper, SIL), path(island, SIL), trees]),
      path('M104 46v26', 'none', 'stroke="#c8f0ff" stroke-width="2.4" opacity=".9"'), `<ellipse cx="104" cy="74" rx="5" ry="2" fill="#ffffff" opacity=".7" filter="url(#spray)"/>`,
      path('M88 60h4v-4l2 -2 2 2v4h4v4h-12Z', '#e8dcc0'), path('M92 62h2v2h-2z', '#ffd070'),
      eye(194, 92, 1, '#ffe04a'),
      path('M-6 104H206V146H-6Z', '#2a5a6a', 'opacity=".92"'), path('M10 112q10 -2 20 0M150 118q10 -2 20 0M60 130q14 -2 28 0', 'none', 'stroke="#e8f8f0" stroke-width=".7" opacity=".6"'),
      path('M14 104q10 -6 20 0M170 104q10 -6 20 0', 'none', 'stroke="#ffffff" stroke-width="1.2" opacity=".8"'),
      ...[[2, 132, 'M0 132l1.5 -4 1.5 4z'], [6, 134, 'M6 134l1.5 -4 1.5 4z']].map(([, , d]) => path(d, '#1e3a34')).join(''),
      specks(R, 14, 0, 0, 200, 100, '#ffffff', 0.3, 0.8, 0.8),
    ],
  );
}
