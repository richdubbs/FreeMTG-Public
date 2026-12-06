// Creature kinds, part 4: Spirits and Elementals, one portrait per color.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, moon, grass, oak, pine, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, rays, sparkles } from './spellkit.mjs';
import { soldier } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const dot = (x, y, r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
/** A biped's body cut off below `cut` (for spirits whose lower body is a wisp). */
const upper = (id, b, cut) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(cut + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>`;
/** Two glowing eyes. */
const eyes2 = (x, y, dx, r, col) => [x - dx, x + dx].map((ex) => circ(ex, y, r * 2.8, col, 'opacity=".75" filter="url(#glow)"') + circ(ex, y, r, '#ffffff')).join('');
/** A soft colored glow in the shape of d, drawn behind a silhouette. */
const aura = (d, col, op = 0.6) => `<g opacity="${op}" filter="url(#smoke)">${solid(d, col)}</g>`;
const ring = (x, y, r, c, w = 1.2) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="${c}" stroke-width="${r1(w * 3)}" opacity=".5" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="#fffbe8" stroke-width="${r1(w)}"/>`;
const chapel = (x, gy, s, fill) => path(`M${r1(x - 6 * s)} ${gy}v${r1(-8 * s)}l${r1(6 * s)} ${r1(-4 * s)}l${r1(6 * s)} ${r1(4 * s)}v${r1(8 * s)}ZM${r1(x + 2 * s)} ${r1(gy - 9 * s)}v${r1(-8 * s)}l${r1(1.6 * s)} ${r1(-6 * s)}l${r1(1.6 * s)} ${r1(6 * s)}v${r1(8 * s)}Z`, fill);
const gravestone = (x, gy, w, h) => `M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`;
const cross = (x, gy, h) => `M${r1(x - 1.1)} ${gy}V${r1(gy - h)}h2.2V${gy}ZM${r1(x - h * 0.3)} ${r1(gy - h * 0.72)}h${r1(h * 0.6)}v2h${r1(-h * 0.6)}Z`;
/** A bare dead tree: a trunk with a few crooked branches. */
const deadTree = (x, gy, h, lean = 1) => taper([[x, gy, h * 0.12], [x + lean * h * 0.05, gy - h * 0.5, h * 0.08], [x - lean * h * 0.05, gy - h, h * 0.02]]) + taper([[x + lean * h * 0.03, gy - h * 0.45, h * 0.05], [x + lean * h * 0.25, gy - h * 0.65, h * 0.03], [x + lean * h * 0.35, gy - h * 0.62, h * 0.01]]) + taper([[x, gy - h * 0.6, h * 0.04], [x - lean * h * 0.22, gy - h * 0.8, h * 0.02], [x - lean * h * 0.3, gy - h * 0.86, h * 0.008]]) + taper([[x, gy - h * 0.75, h * 0.03], [x + lean * h * 0.16, gy - h * 0.92, h * 0.01]]);
/** Lines on water. */
const waterLines = (R, n, x0, x1, y0, y1, col, op = 0.5) => stroke(Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1); return `M${r1(x)} ${r1(y)}h${r1(between(R, 6, 22))}`; }).join(''), 0.7, col, `opacity="${op}"`);
/** Jagged glowing cracks between points (a list of polylines). */
const cracks = (lines, w, glowC, core) => { const d = lines.map((pts) => 'M' + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')).join(''); return stroke(d, w * 3, glowC, 'opacity=".6" filter="url(#glow)"') + stroke(d, w, core); };

/** A wing of long separate feathers fanning up and out from the shoulder (dir -1 left, 1 right). */
const fanWing = (x, y, len, dir) => {
  const n = 8; let d = smooth([[x, y + 4], [x + dir * len * 0.1, y - len * 0.5], [x + dir * len * 0.4, y - len * 0.7], [x + dir * len * 0.75, y - len * 0.45], [x + dir * len * 0.7, y - len * 0.1], [x + dir * len * 0.3, y + len * 0.1]]);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = (-1.45 + t * 1.25), L = len * (0.95 - t * 0.35), bx = x + dir * len * (0.08 + t * 0.32), by = y - len * (0.2 + 0.18 * Math.sin(t * Math.PI)); const ex = bx + dir * Math.cos(a) * L * 0.9 * (0.5 + t * 0.6), ey = by + Math.sin(a) * L * 0.8; d += taper([[bx, by, 8], [(bx + ex) / 2 + dir * 2, (by + ey) / 2, 8.5], [ex, ey, 3]]); }
  return d;
};

/* ------------------------------------------------------------------ spirits */

/** White Spirit: a winged guardian spirit with a halo floats above a golden wheat field at dawn, arms open, its body fading into a curling wisp of light. */
export function nspiritw() {
  const R = rng(40401);
  const b = biped({ x: 100, ground: 124, h: 70, build: 0.95, stance: 0.4, robe: 1, armL: [0.9, 1.0, 2.1, 1.5], armR: [0.9, 1.0, 2.1, 1.5] });
  const u = b.unit, [hx, hy] = b.head;
  const tail = taper([[hx, b.waistY - u * 0.3, u * 1.8], [hx - u * 0.5, b.waistY + u * 1.3, u * 1.5], [hx + u * 0.3, b.waistY + u * 2.6, u * 1.0], [hx + u * 1.5, b.waistY + u * 3.3, u * 0.55], [hx + u * 2.5, b.waistY + u * 2.9, u * 0.2]]);
  const wings = fanWing(hx - u * 0.5, b.shoulderY + u * 0.2, 44, -1) + fanWing(hx + u * 0.5, b.shoulderY + u * 0.2, 44, 1);
  return svg(defs([[0, '#3a3462'], [0.45, '#c89058'], [0.78, '#ffe0a0'], [1, '#fff6d8']], '#fff0c0'), [
    rect('url(#sky)'), pool('sun', 100, 62, 80, '#fff0c0', 0.75), rays(100, 62, 24, 120, 26, '#fff4d0', 1.2, 0.3),
    ridge(R, 108, 3, 6, '#b08a5a'), chapel(168, 110, 1, '#8a6a44'), chapel(30, 110, 0.7, '#9a7a50'),
    ground(112, '#8a6428'), grass(R, 114, 142, 70, '#d8b060', 3, 7), grass(R, 128, 146, 40, '#6a4a1a', 5, 10),
    beam(100, -4, 100, 118, 6, 30, '#fff8e0', 0.25), pool('gl', hx + u, 122, 30, '#fff0c0', 0.7),
    aura(wings + tail, '#ffe8a0', 0.55),
    ring(hx, hy - u * 0.3, u * 1.25, '#ffe070', 1.4),
    g('filter="url(#rim)"', [solid(wings, SIL), upper('swc', b, b.waistY + u * 0.4), path(tail, SIL)]),
    eyes2(hx, hy, u * 0.22, u * 0.09, '#ffe890'),
    sparkles(R, 14, 20, 20, 180, 110, '#fffbe0', 1.8), specks(R, 30, 60, 90, 140, 125, '#fff4c0', 0.3, 1),
  ]);
}

/** Blue Spirit: a long ribbon-bodied sky spirit with streaming hair flies low over a moonlit stormy sea, reaching ahead with both hands, cold blue light trailing behind it. */
export function nspiritu() {
  const R = rng(40402);
  const body = taper([[146, 62, 11], [128, 68, 12], [106, 64, 10], [84, 54, 8], [62, 50, 6], [42, 56, 4], [24, 52, 2], [12, 44, 0.8]]);
  const head = smooth([[136.0, 53.0], [139.0, 41.0], [148.0, 33.5], [158.5, 35.0], [163.0, 41.0], [163.8, 47.0], [168.2, 53.8, 0], [163.8, 55.2], [165.2, 58.2], [163.0, 59.8], [163.8, 62.8], [158.5, 67.2], [151.0, 66.5], [145.0, 71.0], [137.5, 65.0]]);
  const arms = taper([[144, 66, 4.4], [158, 74, 3.2], [172, 70, 2.4]]) + dot(173, 69.5, 1.9) + taper([[142, 64, 4.2], [158, 66, 3], [174, 60, 2.2]]) + dot(175, 59.5, 1.8);
  const hair = taper([[144, 40, 6], [130, 36, 3.6], [110, 38, 2.4], [90, 30, 1], [76, 32, 0.4]]) + taper([[142, 48, 4.4], [124, 46, 3], [104, 50, 1.8], [84, 44, 0.4]]) + taper([[150, 36, 4], [136, 28, 2.6], [120, 26, 1.2], [102, 20, 0.3]]);
  const all = body + head + arms + hair;
  return svg(defs([[0, '#030a22'], [0.5, '#123a6a'], [1, '#3a7ab0']], '#bfeaff'), [
    rect('url(#sky)'), moon(40, 26, 11, '#e0f0ff', 3), path(cloud(120, 14, 40) + cloud(186, 24, 30), '#0a1e40', 'opacity=".9"'),
    zap(bolt(192, 24, 186, 84, 40421, 6, 4), 1, '#8ad8ff', '#f4fbff'),
    ground(98, '#0c2a50'), waterLines(R, 26, -6, 200, 100, 140, '#bfe4ff', 0.5),
    path('M-6 112Q20 98 44 106Q64 96 84 108Q110 96 136 106Q160 96 184 108L206 104V146H-6Z', '#0a2244'),
    stroke('M-6 112Q20 98 44 106M84 108Q110 96 136 106M160 102Q174 100 184 108', 1.2, '#e8f8ff', 'opacity=".7"'),
    pool('sp', 110, 58, 60, '#6ac8ff', 0.45), aura(all, '#8ad8ff', 0.7),
    g('filter="url(#rim)"', [solid(all, SIL)]),
    circ(157, 46, 3.6, '#8ad8ff', 'opacity=".85" filter="url(#glow)"'), path('M154.4 46.2Q157.2 44.4 160 46Q157.2 47.6 154.4 46.2Z', '#ffffff'),
    specks(R, 40, 0, 20, 140, 90, '#cfefff', 0.3, 1.1, 0.9), sparkles(R, 8, 0, 10, 200, 80, '#e8f8ff', 1.5),
  ]);
}

/** Black Spirit: a hooded wraith in a tattered shroud rises out of an open grave under a violet moon, its long bony clawed arms reaching outward. */
export function nspiritb() {
  const R = rng(40403);
  const hood = smooth([[86, 54], [84, 40], [90, 30], [98, 26, 0], [106, 31], [110, 42], [108, 54]]);
  const shroud = smooth([[86, 50], [74, 60], [68, 80], [70, 98], [74, 112, 0], [80, 100], [86, 116, 0], [92, 102], [98, 118, 0], [104, 102], [110, 116, 0], [116, 100], [124, 110, 0], [126, 86], [122, 62], [108, 50]]);
  const armL = taper([[78, 62, 9], [62, 70, 7], [50, 66, 5]]) + taper([[52, 67, 2.4], [40, 58, 1.8], [32, 50, 1.4]]);
  const armR = taper([[116, 62, 9], [132, 70, 7], [144, 66, 5]]) + taper([[142, 67, 2.4], [154, 58, 1.8], [162, 50, 1.4]]);
  const claws = (x, y, d) => [-1, 0, 1].map((k) => taper([[x, y, 1.2], [x + d * (3 + k), y - 5 + k * 2.4, 0.7], [x + d * (5 + k * 1.5), y - 6 + k * 4, 0.2]])).join('');
  const tatters = taper([[50, 68, 3], [46, 80, 2], [48, 90, 0.4]]) + taper([[144, 68, 3], [148, 80, 2], [146, 90, 0.4]]) + taper([[58, 72, 2.4], [56, 84, 0.4]]) + taper([[136, 72, 2.4], [138, 84, 0.4]]);
  const wraith = hood + shroud + armL + armR + claws(32, 50, -1) + claws(162, 50, 1) + tatters;
  return svg(defs([[0, '#0a0414'], [0.5, '#2e1440'], [1, '#6a3a7a']], '#e0c0ff'), [
    rect('url(#sky)'), moon(156, 28, 13, '#e8d8ff', 3), path(cloud(40, 30, 30) + cloud(110, 12, 26), '#1a0a28', 'opacity=".85"'),
    ridge(R, 104, 4, 6, '#2a1438'),
    g('filter="url(#rim)"', [path(deadTree(16, 120, 70, 1) + deadTree(186, 118, 50, -1), SIL)]),
    ground(116, '#140a1a'),
    pool('gr', 98, 118, 50, '#b070ff', 0.7), path('M74 116H124L128 128H70Z', '#1e0c2a'), aura(hood + armL + armR, '#b880ff', 0.5),
    g('filter="url(#rim)"', [path(wraith, SIL), path(gravestone(44, 124, 10, 16) + gravestone(156, 126, 12, 18) + cross(176, 122, 14) + cross(26, 128, 12), SIL), path('M58 126Q66 114 78 118L80 126ZM118 118Q132 114 140 126H116Z', SIL)]),
    
    `<ellipse cx="97" cy="42" rx="5.5" ry="7.5" fill="#2a1240"/>`, eyes2(97, 41, 2.4, 0.9, '#d8a8ff'),
    specks(R, 40, 50, 30, 150, 118, '#d8b8ff', 0.3, 1, 0.8), path(Array.from({ length: 5 }, (_, i) => taper([[70 + i * 14, 120, 1.8], [66 + i * 14 + between(R, -4, 4), 104, 1.2], [72 + i * 14, 92, 0.3]])).join(''), '#c8a0ff', 'opacity=".35"'),
  ]);
}

/** Red Spirit: a masked spirit of smoke and embers rises dancing out of a great bonfire at a mountain shrine, arms arched over its head and ribbons of sparks swirling around it. */
export function nspiritr() {
  const R = rng(40404);
  const b = biped({ x: 100, ground: 110, h: 58, build: 0.9, stance: 0.4, armL: [0.9, -1.1, 0.4, -2.6], armR: [1.1, -0.9, 0.7, -2.4] });
  const u = b.unit, [hx, hy] = b.head;
  const tail = taper([[hx, b.waistY - u * 0.3, u * 1.5], [hx + u * 0.6, b.waistY + u * 1.2, u * 1.25], [hx - u * 0.5, b.waistY + u * 2.4, u * 1.0], [hx + u * 0.2, b.waistY + u * 3.6, u * 0.8]]);
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const ribbons = taper([[lx, ly, 1.6], [lx - 14, ly + 6, 1.4], [lx - 20, ly + 22, 1.1], [lx - 30, ly + 30, 0.4]]) + taper([[rx, ry, 1.6], [rx + 14, ry + 4, 1.4], [rx + 22, ry + 20, 1.1], [rx + 34, ry + 26, 0.4]]);
  const lantern = (x, gy) => `M${x - 3} ${gy}h6l-1 -3h-4ZM${x - 1.5} ${gy - 3}v-8h3v8ZM${x - 5} ${gy - 11}h10v-7h-10ZM${x - 7} ${gy - 18}L${x} ${gy - 23}L${x + 7} ${gy - 18}Z`;
  const logs = 'M76 120L124 110L126 114L78 124ZM74 112L122 122L120 126L72 116Z';
  const spiral = (k) => { let d = ''; for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * Math.PI * 3 + k, r = 14 + t * 18; d += `${i ? 'L' : 'M'}${r1(100 + Math.cos(a) * r)} ${r1(118 - t * 80 + Math.sin(a) * r * 0.3)}`; } return d; };
  return svg(defs([[0, '#1a0606'], [0.5, '#6a1a0e'], [0.85, '#e0602a'], [1, '#ffb060']], '#ffd8a0'), [
    rect('url(#sky)'), path('M-6 104L24 60L44 80L70 44L96 82L118 56L150 90L176 50L206 84V146H-6Z', '#3a0e0a'), path('M-6 112L30 86L60 104L90 90L130 108L170 88L206 104V146H-6Z', '#250808'),
    ground(118, '#1a0806'),
    pool('bf', 100, 104, 70, '#ff7a2a', 0.8),
    g('filter="url(#rim)"', [path(lantern(30, 120) + lantern(170, 120), SIL)]), path('M27 106h6v4h-6ZM167 106h6v4h-6Z', '#ffd070'),
    aura(tail + ribbons, '#ff9a4a', 0.5),
    g('filter="url(#rim)"', [upper('src', b, b.waistY + u * 0.3), path(tail + ribbons, SIL), path(logs, SIL)]),
    path(flames(R, 9, 80, 120, 120, 14, 30, 6, 11), 'url(#fire)'), path(flames(R, 5, 88, 112, 120, 6, 14, 4, 6), '#fff0b0', 'opacity=".85"'),
    path(smooth([[hx - u * 0.46, hy - u * 0.5], [hx, hy - u * 0.62], [hx + u * 0.46, hy - u * 0.5], [hx + u * 0.42, hy + u * 0.2], [hx, hy + u * 0.6], [hx - u * 0.42, hy + u * 0.2]]), '#f0dcb8'),
    path(`M${r1(hx - u * 0.32)} ${r1(hy - u * 0.08)}q${r1(u * 0.16)} ${r1(-u * 0.16)} ${r1(u * 0.26)} 0ZM${r1(hx + u * 0.06)} ${r1(hy - u * 0.08)}q${r1(u * 0.16)} ${r1(-u * 0.16)} ${r1(u * 0.26)} 0Z`, '#1a0606', `stroke="#1a0606" stroke-width="${r1(u * 0.08)}"`),
    stroke(`M${r1(hx)} ${r1(hy - u * 0.5)}v${r1(u * 0.25)}M${r1(hx - u * 0.18)} ${r1(hy + u * 0.32)}q${r1(u * 0.18)} ${r1(u * 0.1)} ${r1(u * 0.36)} 0`, u * 0.07, '#c8301a'),
    stroke(spiral(0), 1, '#ffd070', 'opacity=".6" stroke-dasharray="1 3"'), stroke(spiral(Math.PI), 1, '#ff8a3a', 'opacity=".6" stroke-dasharray="1 4"'),
    specks(R, 50, 50, 20, 150, 115, '#ffd08a', 0.3, 1.2),
  ]);
}

/** Green Spirit: a tall gaunt forest spirit with a pale wooden mask and a crown of leafy twigs walks through the deep woods, a glowing lantern hanging from its long hand. */
export function nspiritg() {
  const R = rng(40405);
  const b = biped({ x: 92, ground: 124, h: 82, build: 0.78, stance: 0.7, armR: [0.7, 1.2, 1.5, 2.4], armL: [0.2, 1.5, 0.25, 3.0] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.R;
  const twig = (x, y, a, len) => { const e = [x + Math.cos(a) * len, y + Math.sin(a) * len], m = [x + Math.cos(a) * len * 0.55, y + Math.sin(a) * len * 0.55]; return { d: taper([[x, y, 1.3], [m[0], m[1], 0.8], [e[0], e[1], 0.3]]) + taper([[m[0], m[1], 0.7], [m[0] + Math.cos(a - 0.7) * len * 0.4, m[1] + Math.sin(a - 0.7) * len * 0.4, 0.3]]), tips: [e, [m[0] + Math.cos(a - 0.7) * len * 0.4, m[1] + Math.sin(a - 0.7) * len * 0.4]] }; };
  const tw = [[-0.4, -2.1, 13], [-0.1, -1.8, 14], [0.15, -1.4, 13], [0.4, -1.1, 11]].map(([dx, a, l]) => twig(hx + dx * u, hy - u * 0.6, a, l));
  const leaf = (x, y, a) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="1.8" ry=".7" transform="rotate(${r1(a)} ${r1(x)} ${r1(y)})"/>`;
  const leaves = tw.flatMap((t) => t.tips).map(([x, y], i) => leaf(x, y, i * 47)).join('');
  const cloak = smooth([[hx - u * 1.0, b.shoulderY - u * 0.2], [hx - u * 1.7, b.shoulderY + u * 1.2], [hx - u * 1.5, b.waistY - u * 0.2, 0], [hx - u * 1.0, b.waistY - u * 0.9], [hx - u * 0.7, b.waistY + u * 0.3, 0], [hx - u * 0.1, b.waistY - u * 0.6], [hx + u * 0.4, b.waistY + u * 0.2, 0], [hx + u * 0.8, b.waistY - u * 0.8], [hx + u * 1.3, b.waistY - u * 0.1, 0], [hx + u * 1.5, b.shoulderY + u * 1.0], [hx + u * 1.0, b.shoulderY - u * 0.2]]);
  return svg(defs([[0, '#0a1a0a'], [0.5, '#2a5a20'], [1, '#c8d070']], '#e0ffb0'), [
    rect('url(#sky)'), pool('sun', 130, 70, 80, '#f0f0a0', 0.5),
    ...[[150, 18], [176, 16], [24, 14], [6, 18]].map(([x, w]) => beam(x, -4, x - 20, 124, w * 0.4, w, '#f8f8c0', 0.18)),
    g('', [14, 40, 64, 124, 148, 172, 196].map((x, i) => pine(x, 122, 50 + (i % 3) * 12, '#1e3a18'))),
    ground(120, '#122410'), grass(R, 120, 142, 90, '#3a6a20', 3, 9),
    g('filter="url(#rim)"', [path(taper([[176, 130, 12], [174, 60, 9], [178, -6, 8]]) + taper([[175, 70, 4], [156, 50, 2.4], [146, 46, 0.8]]) + taper([[176, 40, 3.4], [194, 22, 1.4]]) + taper([[20, 132, 11], [22, 60, 8], [18, -6, 7]]) + taper([[21, 76, 3.6], [38, 58, 2], [46, 56, 0.6]]) + 'M160 130Q176 118 192 130ZM6 132Q20 122 36 132Z', SIL)]),
    pool('lan', lx + 1, ly + 10, 26, '#e8ff9a', 0.85),
    g('filter="url(#rim)"', [fig(b), path(cloak, SIL), solid(tw.map((t) => t.d).join(''), SIL), `<g fill="${SIL}">${leaves}</g>`, stroke(`M${r1(lx)} ${r1(ly)}v5`, 0.7)]),
    path(smooth([[hx - u * 0.42, hy - u * 0.45], [hx, hy - u * 0.6], [hx + u * 0.42, hy - u * 0.45], [hx + u * 0.38, hy + u * 0.25], [hx, hy + u * 0.62], [hx - u * 0.38, hy + u * 0.25]]), '#d8d4a8'),
    eyes2(hx, hy - u * 0.05, u * 0.18, u * 0.06, '#9aff6a'), circ(hx - u * 0.18, hy - u * 0.05, u * 0.12, '#1a2a10', 'opacity=".7"'), circ(hx + u * 0.18, hy - u * 0.05, u * 0.12, '#1a2a10', 'opacity=".7"'), circ(hx - u * 0.18, hy - u * 0.05, u * 0.05, '#d0ffa0'), circ(hx + u * 0.18, hy - u * 0.05, u * 0.05, '#d0ffa0'),
    path(`M${r1(lx - 3)} ${r1(ly + 5)}h6v8h-6ZM${r1(lx - 4)} ${r1(ly + 5)}h8l-4 -2.5Z`, '#e8ff90', `stroke="${SIL}" stroke-width=".6"`), circ(lx, ly + 9, 1.6, '#ffffff'),
    specks(R, 40, 10, 30, 190, 120, '#e0ff8a', 0.4, 1.2),
  ]);
}

/** Multicolor Spirit: a moth-winged spirit hovers over a still lake where golden sunset meets blue night, lifting a glowing orb of gold and blue above its head. */
export function nspiritm() {
  const R = rng(40406);
  const b = biped({ x: 100, ground: 112, h: 58, build: 0.9, stance: 0.4, armL: [0.9, -0.9, 0.35, -2.5], armR: [0.9, -0.9, 0.35, -2.5] });
  const u = b.unit, [hx, hy] = b.head;
  const ox = hx, oy = Math.min(b.hands.L[1], b.hands.R[1]) - 5;
  const tail = taper([[hx, b.waistY - u * 0.3, u * 1.5], [hx + u * 0.5, b.waistY + u * 1.3, u * 1.2], [hx - u * 0.3, b.waistY + u * 2.6, u * 0.7], [hx - u * 1.4, b.waistY + u * 3.2, u * 0.25]]);
  const wing = (d) => { const sx = hx + d * u * 0.4, sy = b.shoulderY + u * 0.4; return smooth([[sx, sy - 2], [sx + d * 18, sy - 22], [sx + d * 40, sy - 26], [sx + d * 50, sy - 14, 0], [sx + d * 40, sy + 2], [sx + d * 14, sy + 6]]) + smooth([[sx, sy + 6], [sx + d * 16, sy + 8], [sx + d * 28, sy + 18], [sx + d * 24, sy + 26, 0], [sx + d * 10, sy + 20], [sx, sy + 12]]); };
  const wings = wing(-1) + wing(1);
  return svg(defs([[0, '#0a1030'], [0.55, '#4a4a80'], [1, '#e0b080']], '#ffffff', [lin('split', [[0, '#ffb050'], [0.45, '#e09060'], [0.6, '#5a7ac0'], [1, '#1a3a8a']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)', 0.65), pool('sunL', 24, 96, 70, '#ffd080', 0.8), moon(170, 30, 8, '#e0f0ff', 2.5), specks(R, 30, 120, 4, 200, 60, '#e8f4ff', 0.3, 0.9),
    ridge(R, 96, 4, 6, '#2a2440'),
    ground(98, '#1a2a50'), path('M-6 98H206V146H-6Z', 'url(#split)', 'opacity=".35"'), path('M10 102h50M16 108h40M22 116h30M30 124h18', 'none', 'stroke="#ffd890" stroke-width="1.2" opacity=".6"'), waterLines(R, 30, -6, 200, 102, 140, '#ffe0b0', 0.4),
    stroke('M70 120h60M80 126h40M86 132h28', 1, '#e8f0ff', 'opacity=".5"'),
    pool('orb', ox, oy, 40, '#ffffff', 0.5), aura(wings, '#ffd890', 0.35),
    g('filter="url(#rim)"', [solid(wings, SIL), upper('smc', b, b.waistY + u * 0.3), path(tail, SIL)]),
    stroke(`M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 1.5)}l-16 -6M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 2.0)}l-12 6M${r1(hx + u * 0.6)} ${r1(b.shoulderY + u * 1.5)}l16 -6M${r1(hx + u * 0.6)} ${r1(b.shoulderY + u * 2.0)}l12 6`, 0.6, '#fff0d0', 'opacity=".35"'),
    circ(ox, oy, 9, '#ffe0a0', 'opacity=".7" filter="url(#glow)"'),
    path(`M${ox} ${oy - 6}A6 6 0 0 0 ${ox} ${oy + 6}Z`, '#ffd060'), path(`M${ox} ${oy - 6}A6 6 0 0 1 ${ox} ${oy + 6}Z`, '#6ac0ff'), circ(ox, oy, 2.4, '#ffffff'),
    eyes2(hx, hy, u * 0.22, u * 0.09, '#ffffff'),
    sparkles(R, 8, 10, 10, 90, 90, '#ffe8b0', 1.6), sparkles(R, 8, 110, 10, 190, 90, '#cfe8ff', 1.6),
  ]);
}

/* ------------------------------------------------------------------ elementals */

/** White Elemental: a towering colossus of pale stone blocks with a blazing sun in its chest raises a fist over a golden plain, a tiny walled town and soldiers at its feet. */
export function nelementalw() {
  const R = rng(40407);
  const b = biped({ x: 100, ground: 120, h: 96, build: 1.6, stance: 0.9, armR: [1.0, -0.5, 0.8, -2.0], armL: [0.5, 1.3, 0.7, 2.6], head: 'M-0.85 -1H0.85L0.95 0.9H-0.95Z' });
  const u = b.unit, [hx, hy] = b.head, cy = b.shoulderY + u * 1.0;
  const block = (x, y, w, h, a) => `<rect x="${r1(x - w / 2)}" y="${r1(y - h / 2)}" width="${r1(w)}" height="${r1(h)}" transform="rotate(${a} ${r1(x)} ${r1(y)})"/>`;
  const plates = [[hx - u * 1.7, b.shoulderY + u * 0.1, u * 1.4, u * 1.0, -12], [hx + u * 1.7, b.shoulderY + u * 0.1, u * 1.4, u * 1.0, 12], [b.elbows.L[0], b.elbows.L[1], u * 1.0, u * 0.8, 20], [b.elbows.R[0], b.elbows.R[1], u * 1.0, u * 0.8, -30], [b.hands.R[0], b.hands.R[1], u * 1.0, u * 1.0, 10], [b.hands.L[0], b.hands.L[1] + 1, u * 0.9, u * 0.9, -8], [hx - u * 0.9, b.hipY + u * 1.4, u * 0.9, u * 1.2, 8], [hx + u * 0.9, b.hipY + u * 1.4, u * 0.9, u * 1.2, -8]].map((p) => block(...p)).join('');
  const town = 'M140 116v-6h4v-3h3v3h6v-5l3 -4 3 4v5h6v-3h3v3h4v6Z';
  return svg(defs([[0, '#4a4070'], [0.45, '#d8a868'], [0.8, '#ffe8b0'], [1, '#fff8e0']], '#fff4c8'), [
    rect('url(#sky)'), pool('sky1', 100, 60, 90, '#fff4d0', 0.6), path(cloud(30, 30, 30) + cloud(176, 22, 34), '#fff0d0', 'opacity=".55"'),
    ridge(R, 106, 4, 6, '#b89868'), ground(114, '#8a6a34'), grass(R, 116, 142, 80, '#c8a058', 3, 8),
    path(town, '#3a2a1a'), path('M146 112h1v1h-1ZM163 111h1v1h-1Z', '#ffd070'), g('filter="url(#rim)"', [[30, 10], [38, 10.5], [46, 9.8], [54, 10.2]].map(([x, h]) => soldier(x, 120, h))),
    pool('core', hx, cy, 40, '#ffe070', 0.7),
    g('filter="url(#rim)"', [fig(b), `<g fill="${SIL}">${plates}</g>`]),
    cracks([[[hx - u * 1.2, b.shoulderY + u * 0.4], [hx - u * 0.6, cy - u * 0.4]], [[hx + u * 1.2, b.shoulderY + u * 0.5], [hx + u * 0.6, cy - u * 0.3]], [[hx, cy + u * 0.6], [hx - u * 0.3, b.hipY], [hx + u * 0.2, b.hipY + u * 0.8]], [[hx - u * 0.8, b.waistY], [hx - u * 0.3, b.waistY + u * 0.3]], [[b.elbows.R[0], b.elbows.R[1]], [b.hands.R[0], b.hands.R[1] + u * 0.5]]], 0.6, '#ffd060', '#fff6d0'),
    rays(hx, cy, u * 0.7, u * 1.6, 12, '#fff0a0', 0.8, 0.8), circ(hx, cy, u * 0.65, '#ffe070', 'filter="url(#soft)"'), circ(hx, cy, u * 0.4, '#fffbe8'),
    path(`M${r1(hx - u * 0.55)} ${r1(hy - u * 0.05)}h${r1(u * 0.4)}v${r1(u * 0.14)}h${r1(-u * 0.4)}ZM${r1(hx + u * 0.15)} ${r1(hy - u * 0.05)}h${r1(u * 0.4)}v${r1(u * 0.14)}h${r1(-u * 0.4)}Z`, '#fff0a0'), circ(hx, hy, u * 0.6, '#ffe070', 'opacity=".35" filter="url(#glow)"'),
    sparkles(R, 10, 10, 10, 190, 100, '#fffbe0', 1.6),
  ]);
}

/** Blue Elemental: a living wave rises out of a stormy sea, its arms curling breakers crested with foam and its eyes glowing, a tiny sailing boat tossed below. */
export function nelementalu() {
  const R = rng(40408);
  const torso = smooth([[66, 114], [76, 94], [76, 74], [84, 60], [100, 56], [116, 60], [124, 74], [124, 94], [134, 114]]);
  const head = smooth([[90, 60], [88, 46], [94, 36], [106, 32], [118, 34, 0], [112, 38], [114, 46], [112, 60]]);
  const armL = taper([[82, 66, 13], [62, 62, 11], [46, 48, 8], [48, 32, 5.5], [58, 26, 3.6], [64, 32, 2], [60, 36, 0.8]]);
  const armR = taper([[118, 66, 13], [138, 72, 11], [156, 64, 8], [162, 48, 5.5], [154, 40, 3.6], [148, 46, 2], [152, 50, 0.8]]);
  const all = torso + head + armL + armR;
  const foam = 'M46 46Q44 32 56 26Q64 26 64 32M162 50Q166 40 156 38Q148 40 148 46M94 36Q104 30 118 34M84 60Q88 52 90 46';
  const boat = 'M22 106Q28 110 38 108L40 104H20ZM29 104V90L37 102Z';
  return svg(defs([[0, '#020818'], [0.5, '#0e2e5a'], [1, '#2a6a9a']], '#c8f0ff'), [
    rect('url(#sky)'), path(cloud(30, 14, 40) + cloud(110, 4, 44) + cloud(180, 16, 40), '#08142c'),
    zap(bolt(176, 14, 186, 70, 40481, 6, 5), 1.1, '#8ad8ff', '#f4fbff'), zap(bolt(24, 10, 14, 60, 40482, 5, 5), 0.9, '#8ad8ff', '#f4fbff'),
    ground(100, '#0c3058'), waterLines(R, 20, -6, 200, 102, 140, '#bfe4ff', 0.45),
    pool('wv', 100, 70, 70, '#4aa8e8', 0.45),
    g('filter="url(#rim)"', [path(all, SIL), path(boat, SIL)]),
    stroke('M60 48Q66 70 72 90M140 60Q132 80 126 100M92 70Q96 90 94 110M108 70Q104 92 108 112', 0.8, '#6ac8ff', 'opacity=".45"'),
    stroke(foam, 3.6, '#bfeaff', 'opacity=".6" filter="url(#glow)"'), stroke(foam, 1.3, '#f4fbff'),
    eyes2(102, 44, 3.6, 1, '#6ae0ff'),
    path('M-6 118Q20 104 44 112Q70 100 100 112Q130 100 160 112Q184 104 206 110V146H-6Z', '#0a2850'),
    stroke('M-6 118Q20 104 44 112M70 106Q86 102 100 112M130 104Q146 102 160 112M184 106Q196 106 206 110', 1.3, '#e8f8ff', 'opacity=".8"'),
    specks(R, 40, 40, 20, 170, 116, '#e8f8ff', 0.4, 1.3), specks(R, 30, 0, 60, 200, 100, '#bfe4ff', 0.3, 0.8, 0.6),
  ]);
}

/** Black Elemental: a hunched mass of swamp mud and roots drags its long dripping arms through black water under a violet moon, skulls caught in its body and eyes burning violet. */
export function nelementalb() {
  const R = rng(40409);
  const body = smooth([[56, 116], [56, 96], [64, 76], [80, 62], [98, 58], [116, 62], [128, 72], [136, 88], [140, 116]]);
  const head = smooth([[118, 70], [122, 62], [132, 60], [142, 64], [146, 72], [144, 82], [134, 86], [124, 82]]);
  const armR = taper([[132, 78, 12], [146, 92, 9], [154, 106, 7], [158, 114, 6]]) + taper([[156, 112, 3], [150, 118, 2], [144, 120, 0.8]]) + taper([[158, 113, 3], [160, 120, 2], [158, 124, 0.8]]) + taper([[159, 112, 3], [168, 116, 2], [174, 118, 0.8]]);
  const armL = taper([[70, 78, 12], [56, 92, 9], [48, 106, 7], [44, 114, 6]]) + taper([[44, 112, 3], [36, 116, 2], [30, 118, 0.8]]) + taper([[44, 113, 3], [44, 120, 2], [46, 124, 0.8]]) + taper([[46, 112, 3], [54, 118, 2], [58, 122, 0.8]]);
  const roots = taper([[78, 64, 3], [72, 50, 2], [66, 42, 0.8]]) + taper([[90, 60, 3], [88, 44, 2], [94, 34, 0.6]]) + taper([[104, 59, 2.6], [110, 46, 1.6], [108, 38, 0.6]]) + taper([[72, 50, 1.4], [62, 50, 0.6]]);
  const drips = [[60, 96], [66, 104], [150, 98], [154, 104], [52, 100], [128, 88], [140, 86]].map(([x, y]) => taper([[x, y, 2.6], [x, y + 4, 1.6], [x, y + 7, 0.4]])).join('');
  const all = body + head + armR + armL + roots + drips;
  return svg(defs([[0, '#06040e'], [0.5, '#24123a'], [1, '#4a2a5a']], '#d8b0ff'), [
    rect('url(#sky)'), moon(40, 28, 12, '#e8d8ff', 3), specks(R, 30, 0, 0, 200, 60, '#e0d0ff', 0.3, 0.8),
    g('filter="url(#rim)"', [path(deadTree(12, 112, 64, 1) + deadTree(186, 110, 70, -1) + deadTree(170, 108, 40, 1), SIL)]),
    ridge(R, 106, 3, 6, '#1a0e24'), ground(110, '#140a1e'), waterLines(R, 24, -6, 200, 112, 140, '#c8a8ff', 0.4),
    pool('sw', 100, 84, 64, '#9a5ad8', 0.5), aura(all, '#a060e0', 0.45),
    g('filter="url(#rim)"', [path(all, SIL)]),
    cracks([[[70, 92], [80, 86], [86, 96]], [[100, 74], [108, 82]], [[90, 104], [100, 98], [112, 104]]], 0.5, '#8a4ac8', '#d8a8ff'),
    `<g fill="#cfc0d8" opacity=".85"><path d="M82 82a4 4 0 1 1 8 0v2l-1 1.4h-6l-1 -1.4Z"/><path d="M106 96a3.4 3.4 0 1 1 6.8 0v1.6l-1 1.2h-4.8l-1 -1.2Z"/></g><g fill="#1a0a24"><circle cx="84.6" cy="82.4" r="1.1"/><circle cx="87.4" cy="82.4" r="1.1"/><circle cx="108.3" cy="96.4" r="0.9"/><circle cx="110.7" cy="96.4" r="0.9"/></g>`,
    circ(132, 72, 3.2, '#c080ff', 'opacity=".8" filter="url(#glow)"'), circ(140, 72, 3.2, '#c080ff', 'opacity=".8" filter="url(#glow)"'), circ(132, 72, 1.1, '#ffffff'), circ(140, 72, 1.1, '#ffffff'),
    path('M126 80Q136 86 144 80', 'none', 'stroke="#c080ff" stroke-width=".8" opacity=".6"'),
    path('M-6 124Q50 116 100 124Q150 116 206 124V146H-6Z', '#0c0614'), stroke('M30 122h30M120 124h40M80 130h26', 0.8, '#c8a8ff', 'opacity=".5"'),
    specks(R, 24, 20, 60, 180, 118, '#b8ff9a', 0.4, 1, 0.6),
  ]);
}

/** Red Elemental: a hulking elemental of black volcanic rock split by lava cracks, its head a crown of fire, raises a burning fist before an erupting volcano. */
export function nelementalr() {
  const R = rng(40410);
  const b = biped({ x: 96, ground: 122, h: 86, build: 1.45, stance: 1.0, armR: [1.1, -0.5, 1.5, -1.9], armL: [1.0, 0.9, 2.0, 1.2] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
  const S = b.shoulderY, W = b.waistY, Hp = b.hipY;
  const rocks = [[hx - u * 1.7, S + u * 0.2, u * 0.8], [hx + u * 1.7, S + u * 0.2, u * 0.8], [rx, ry, u * 0.7], [lx, ly, u * 0.65]].map(([x, y, r]) => smooth([[x - r, y + r * 0.2], [x - r * 0.6, y - r * 0.8, 0], [x + r * 0.5, y - r * 0.9], [x + r, y, 0], [x + r * 0.4, y + r * 0.9], [x - r * 0.6, y + r * 0.8]])).join('');
  return svg(defs([[0, '#140404'], [0.5, '#5a120a'], [1, '#d04a1a']], '#ffb070'), [
    rect('url(#sky)'), path('M120 106L150 40H166L196 106Z', '#2a0a08'), pool('vo', 158, 38, 40, '#ff7a2a', 0.9), path(flames(R, 6, 150, 166, 42, 10, 22, 4, 7), 'url(#fire)'), path(cloud(150, 16, 30) + cloud(184, 10, 24), '#3a1410', 'opacity=".9"'),
    stroke('M158 44Q156 70 148 104', 2.4, '#ff8a2a', 'opacity=".8"'), path('M-6 104L20 80L44 96L70 78L96 100L120 106V146H-6Z', '#250808'),
    ground(116, '#1a0806'), stroke('M-6 128Q30 122 60 130T130 126T206 130', 3, '#ff6a1a', 'opacity=".7" filter="url(#glow)"'), stroke('M-6 128Q30 122 60 130T130 126T206 130', 1.2, '#ffd070'),
    pool('el', hx, b.waistY, 60, '#ff6a20', 0.5),
    g('filter="url(#rim)"', [fig(b), path(rocks, SIL)]),
    cracks([[[hx - u * 0.9, S + u * 0.4], [hx - u * 0.3, S + u * 1.2], [hx - u * 0.6, W - u * 0.4], [hx - u * 0.1, Hp]], [[hx + u * 0.8, S + u * 0.5], [hx + u * 0.4, S + u * 1.6], [hx + u * 0.9, W]], [[hx - u * 1.0, Hp + u * 0.6], [hx - u * 1.3, Hp + u * 2.0], [hx - u * 1.5, Hp + u * 2.8]], [[hx + u * 1.0, Hp + u * 0.6], [hx + u * 1.4, Hp + u * 1.8], [hx + u * 1.6, Hp + u * 2.8]], [[b.elbows.R[0], b.elbows.R[1] + u * 0.3], [rx - u * 0.2, ry + u * 0.6]], [[b.elbows.L[0], b.elbows.L[1]], [lx + u * 0.3, ly - u * 0.2]]], 0.7, '#ff6a1a', '#ffd070'),
    path(flames(R, 7, hx - u * 0.6, hx + u * 0.6, hy - u * 0.1, 8, 15, 2.5, 4), 'url(#fire)'), circ(hx, hy - u * 0.5, u * 1.3, '#ff7a2a', 'opacity=".45" filter="url(#glow)"'),
    path(flames(R, 5, rx - u * 0.5, rx + u * 0.5, ry - u * 0.4, 6, 12, 2.4, 3.6), 'url(#fire)'), path(flames(R, 3, hx - u * 2, hx - u * 1.4, S - u * 0.3, 4, 8, 2, 3), 'url(#fire)'), path(flames(R, 3, hx + u * 1.4, hx + u * 2, S - u * 0.3, 4, 8, 2, 3), 'url(#fire)'),
    eyes2(hx, hy + u * 0.05, u * 0.22, u * 0.1, '#ffd04a'),
    specks(R, 50, 0, 10, 200, 120, '#ffb04a', 0.3, 1.2),
  ]);
}

/** Green Elemental: a massive mossy boulder beast knuckle-walks into a sunlit forest clearing, hunched back grown with pines, its low head between heavy rock shoulders and green light glowing in its eyes. */
export function nelementalg() {
  const R = rng(40411);
  const rock = (x, y, r, k = 1) => smooth([[x - r, y + r * 0.25], [x - r * 0.75, y - r * 0.65], [x - r * 0.1, y - r * k], [x + r * 0.7, y - r * 0.75], [x + r, y + r * 0.05], [x + r * 0.7, y + r * 0.75], [x - r * 0.4, y + r * 0.85]]);
  const body = smooth([[52, 104], [50, 86], [60, 70], [80, 56], [104, 42], [128, 36], [146, 42], [154, 56], [150, 74], [132, 86], [104, 94], [76, 102]]);
  const farArm = taper([[128, 56, 16], [124, 84, 12], [130, 104, 10], [134, 118, 9]]) + rock(135, 119, 7);
  const nearArm = taper([[148, 52, 20], [156, 80, 15], [164, 102, 12], [168, 116, 11]]) + rock(170, 118, 9);
  const legs = taper([[62, 90, 22], [54, 106, 17], [58, 122, 15]]) + rock(60, 122, 9, 0.6) + taper([[84, 94, 16], [92, 108, 13], [88, 122, 11]]) + rock(90, 122, 7, 0.6);
  const head = smooth([[142, 66], [146, 58], [158, 55], [167, 58], [171, 64, 0], [168, 70], [170, 76], [164, 81], [152, 80], [144, 74]]);
  const boulders = rock(150, 46, 15) + rock(124, 34, 16) + rock(100, 46, 13) + rock(152, 88, 7) + rock(126, 78, 6);
  const moss = [[96, 94], [110, 90], [72, 100], [160, 88], [128, 84], [150, 78]].map(([x, y], i) => taper([[x, y, 2.4], [x + 1, y + 6 + (i % 3) * 2, 1.4], [x, y + 11 + (i % 2) * 3, 0.3]])).join('');
  const beast = body + farArm + nearArm + legs + head + boulders + moss;
  return svg(defs([[0, '#0a1a0a'], [0.5, '#2a5020'], [0.85, '#a8c060'], [1, '#f0e8a0']], '#e8ffb0'), [
    rect('url(#sky)'), pool('sun', 110, 60, 90, '#f8f0a0', 0.5),
    ...[[40, 14], [100, 20], [160, 14]].map(([x, w]) => beam(x + 20, -4, x - 10, 126, w * 0.4, w, '#fbf8c8', 0.2)),
    g('', [6, 26, 178, 196].map((x, i) => pine(x, 120, 60 + (i % 3) * 14, '#1a3618'))),
    ground(118, '#16300e'), grass(R, 118, 142, 110, '#4a8a28', 3, 9),
    g('filter="url(#rim)"', [solid(beast, SIL), pine(118, 26, 22, SIL), pine(130, 26, 17, SIL), pine(100, 38, 20, SIL), pine(86, 52, 16, SIL), pine(72, 62, 12, SIL)]),
    cracks([[[146, 40], [152, 48], [148, 56]], [[120, 40], [126, 48]], [[90, 70], [98, 78], [94, 86]]], 0.5, '#8aff4a', '#e0ffb0'),
    circ(163, 65, 2.8, '#9aff5a', 'opacity=".85" filter="url(#glow)"'), circ(163, 65, 1, '#ffffff'), circ(155, 65, 2.2, '#9aff5a', 'opacity=".75" filter="url(#glow)"'), circ(155, 65, 0.8, '#ffffff'), stroke('M158 75L166 74', 0.6, '#9aff5a', 'opacity=".6"'),
    path(Array.from({ length: 14 }, () => { const x = between(R, 10, 190), y = between(R, 124, 138); return `M${r1(x)} ${r1(y)}m-1.4 0a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0`; }).join(''), '#f8f0a0', 'opacity=".8"'),
    specks(R, 30, 20, 30, 180, 116, '#e8ff9a', 0.4, 1.1),
  ]);
}

/** Multicolor Elemental: a whirlwind elemental with a storm-cloud body on a twisting funnel spins between a golden plain and a blue sea, sunlight in one hand and lightning in the other. */
export function nelementalm() {
  const R = rng(40412);
  const spine = [[102, 124, 3], [96, 114, 6], [96, 104, 11], [104, 94, 17], [108, 84, 24], [102, 74, 34], [100, 66, 44]];
  const funnel = taper(spine);
  const puffs = [[100, 64, 16], [86, 60, 12], [114, 60, 12], [76, 54, 10], [124, 54, 10], [100, 50, 13]].map(([x, y, s]) => cloud(x, y, s)).join('');
  const headD = cloud(100, 36, 11);
  const armL = taper([[78, 54, 10], [62, 46, 8], [50, 36, 6], [46, 28, 4]]) + cloud(44, 24, 7);
  const armR = taper([[122, 54, 10], [138, 46, 8], [150, 36, 6], [154, 28, 4]]) + cloud(156, 24, 7);
  const all = funnel + puffs + headD + armL + armR;
  const swirl = Array.from({ length: 11 }, (_, i) => { const t = i / 10, k = Math.min(5, Math.floor(t * 6)), f = t * 6 - k, a = spine[k], c = spine[k + 1], x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f, w = (a[2] + (c[2] - a[2]) * f) / 2; return `M${r1(x - w * 0.9)} ${r1(y + 1)}Q${r1(x)} ${r1(y + 3 + w * 0.15)} ${r1(x + w * 0.9)} ${r1(y - 1)}`; }).join('');
  return svg(defs([[0, '#141838'], [0.6, '#4a5a8a'], [1, '#c8b090']], '#ffffff', [lin('split', [[0, '#ffb848'], [0.42, '#e8a060'], [0.58, '#4a7ac8'], [1, '#14408a']], 1, 0)]), [
    rect('url(#sky)'), rect('url(#split)', 0.6), pool('sunL', 30, 40, 60, '#ffe090', 0.8), path(cloud(180, 16, 30), '#1a2a5a'),
    path('M-6 112H100V146H-6Z', '#8a6a30'), path('M100 112H206V146H100Z', '#1a4a80'), grass(R, 114, 142, 40, '#d8b060', 3, 7).replace('<path', '<path clip-path="url(#lh)"'), `<clipPath id="lh"><rect x="-6" y="100" width="106" height="50"/></clipPath>`,
    waterLines(R, 16, 104, 200, 114, 140, '#cfe8ff', 0.6), ridge(R, 112, 3, 6, '#3a3050'),
    pool('wl', 100, 70, 60, '#ffffff', 0.35), path(cloud(104, 122, 22) + cloud(88, 124, 14) + cloud(118, 124, 14), '#c8b8a0', 'opacity=".55" filter="url(#soft)"'),
    ...[[30, 60], [60, 30]].map(([x, w]) => beam(44, 24, x - 20, 118, 2, w * 0.3, '#ffe8a0', 0.3)),
    g('filter="url(#rim)"', [path(all, SIL)]),
    stroke(swirl, 0.9, '#f0f4ff', 'opacity=".55"'),
    circ(44, 24, 9, '#ffd860', 'opacity=".8" filter="url(#glow)"'), circ(44, 24, 4, '#fff8d0'),
    zap(bolt(156, 24, 178, 112, 40491, 6, 6), 1.1, '#8ad8ff', '#f4fbff'), circ(156, 24, 6, '#8ad8ff', 'opacity=".6" filter="url(#glow)"'),
    circ(96, 36, 3, '#ffe890', 'opacity=".8" filter="url(#glow)"'), circ(104, 36, 3, '#8ad8ff', 'opacity=".8" filter="url(#glow)"'), circ(96, 36, 1, '#ffffff'), circ(104, 36, 1, '#ffffff'),
    ...Array.from({ length: 14 }, () => { const a = between(R, 0, Math.PI * 2), r = between(R, 14, 36), y = between(R, 76, 118); return path(`M${r1(100 + Math.cos(a) * r)} ${r1(y)}l2 -1l1 2l-2 1Z`, SIL); }),
    specks(R, 20, 60, 60, 140, 120, '#f0f0ff', 0.3, 0.9),
  ]);
}
