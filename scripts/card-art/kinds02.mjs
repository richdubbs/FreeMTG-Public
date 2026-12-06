// Creature kinds, part 2: wizards and soldiers, one portrait per color.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, sparkle, solid, pine, moon, grass } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames, blade } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, glyph, vortex, wave, rays, sparkles, troop } from './spellkit.mjs';
import { hero, dot, shaft, cape, pauldrons, runes, fireball } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

/* ------------------------------------------------------------------ wizard parts */

/** A tall pointed wizard hat sitting on the head: a wide brim and a cone whose tip bends toward `lean` (head units). */
const wizHat = (b, { tall = 2.8, lean = -0.8, brim = 1.25, droop = 0.15 } = {}) => {
  const u = b.unit, [hx, hy] = b.head, by = hy - u * 0.28;
  const brimD = smooth([[hx - u * brim, by + u * droop], [hx - u * brim * 0.6, by - u * 0.2], [hx, by - u * 0.26], [hx + u * brim * 0.6, by - u * 0.2], [hx + u * brim, by + u * droop], [hx + u * brim * 0.5, by + u * 0.2], [hx, by + u * 0.22], [hx - u * brim * 0.5, by + u * 0.2]]);
  const cone = smooth([[hx - u * 0.62, by], [hx - u * 0.45, by - u * tall * 0.45], [hx + lean * u * 0.45, by - u * tall * 0.85], [hx + lean * u, by - u * tall, 0], [hx + lean * u * 0.15 + u * 0.2, by - u * tall * 0.6], [hx + u * 0.62, by]]);
  return brimD + cone;
};
/** A long beard falling from the chin over the chest. */
const beardOf = (b, len = 1.6, dx = 0) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.42, hy + u * 0.1], [hx - u * 0.5, hy + u * 0.8], [hx + dx * u, hy + u * (0.6 + len), 0], [hx + u * 0.5, hy + u * 0.8], [hx + u * 0.42, hy + u * 0.1]]); };
/** Wide bell sleeves hanging from the forearms. */
const sleeve = (b, side, k = 1) => { const u = b.unit, E = b.elbows[side], Hh = b.hands[side]; const dx = Hh[0] - E[0], dy = Hh[1] - E[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n; const m = [E[0] + dx * 0.78, E[1] + dy * 0.78]; return `M${r1(E[0] + nx * u * 0.3)} ${r1(E[1] + ny * u * 0.3)}L${r1(m[0] + nx * u * 0.7 * k)} ${r1(m[1] + ny * u * 0.7 * k + u * 0.5 * k)}L${r1(m[0] - nx * u * 0.6 * k)} ${r1(m[1] - ny * u * 0.6 * k + u * 0.3 * k)}L${r1(E[0] - nx * u * 0.3)} ${r1(E[1] - ny * u * 0.3)}Z`; };
/** A belted robe flare from the waist (wider than the default robe). */
const robeFlare = (b, sweep = 0) => { const u = b.unit, x = b.head[0], gy = b.ground; return smooth([[x - u * 0.8, b.waistY], [x - u * 1.5 + sweep * u * 0.4, gy - u * 1.4], [x - u * 2.0 + sweep * u, gy, 0], [x - u * 0.6, gy + u * 0.1], [x + u * 0.7, gy + u * 0.1], [x + u * 2.0 + sweep * u, gy, 0], [x + u * 1.5 + sweep * u * 0.4, gy - u * 1.4], [x + u * 0.8, b.waistY]]); };
const robeLines = (b, color, op = 0.35) => { const u = b.unit, x = b.head[0], gy = b.ground; return stroke(`M${r1(x - u * 0.8)} ${r1(b.waistY)}h${r1(u * 1.6)}M${r1(x - u * 0.2)} ${r1(b.waistY + u * 0.5)}L${r1(x - u * 0.5)} ${r1(gy - u * 0.4)}M${r1(x + u * 0.4)} ${r1(b.waistY + u * 0.6)}L${r1(x + u * 0.9)} ${r1(gy - u * 0.5)}`, 0.6, color, `opacity="${op}"`); };

/* ------------------------------------------------------------------ soldier parts */

/** A kite shield: rounded top, point at the bottom, centered on cx. */
const kite = (cx, top, w, h) => `M${r1(cx - w / 2)} ${r1(top + h * 0.08)}Q${r1(cx)} ${r1(top - h * 0.06)} ${r1(cx + w / 2)} ${r1(top + h * 0.08)}Q${r1(cx + w / 2)} ${r1(top + h * 0.55)} ${r1(cx)} ${r1(top + h)}Q${r1(cx - w / 2)} ${r1(top + h * 0.55)} ${r1(cx - w / 2)} ${r1(top + h * 0.08)}Z`;
/** A spearhead at the tip of a shaft built with shaft(). */
const spearHead = (sp, len = 7, w = 2.4) => { const [tx, ty] = sp.top, c = sp.c, s = sp.s, nx = -s, ny = c; const base = [tx - c * len * 0.25, ty - s * len * 0.25]; return `M${r1(tx + c * len)} ${r1(ty + s * len)}L${r1(base[0] + nx * w)} ${r1(base[1] + ny * w)}L${r1(tx - c * len * 0.6)} ${r1(ty - s * len * 0.6)}L${r1(base[0] - nx * w)} ${r1(base[1] - ny * w)}Z`; };
/** A conical nasal helm sitting on the head, with cheek guards. */
const conHelm = (b, peak = 1.35) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 0.62)} ${r1(hy + u * 0.55)}V${r1(hy - u * 0.2)}Q${r1(hx - u * 0.5)} ${r1(hy - u * 0.85)} ${r1(hx)} ${r1(hy - u * peak)}Q${r1(hx + u * 0.5)} ${r1(hy - u * 0.85)} ${r1(hx + u * 0.62)} ${r1(hy - u * 0.2)}V${r1(hy + u * 0.55)}L${r1(hx + u * 0.3)} ${r1(hy + u * 0.7)}V${r1(hy)}H${r1(hx - u * 0.3)}V${r1(hy + u * 0.7)}Z`; };
/** A kettle helm: a round cap with a wide sloping brim. */
const kettle = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx - u * 1.05)} ${r1(hy - u * 0.05)}Q${r1(hx)} ${r1(hy - u * 0.55)} ${r1(hx + u * 1.05)} ${r1(hy - u * 0.05)}L${r1(hx + u * 0.6)} ${r1(hy - u * 0.35)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 1.1)} ${r1(hx)} ${r1(hy - u * 1.1)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 1.1)} ${r1(hx - u * 0.6)} ${r1(hy - u * 0.35)}Z`; };
/** A plume curving back from the top of a helm. */
const plume = (b, dir = -1, k = 1) => { const u = b.unit, [hx, hy] = b.head; return taper([[hx, hy - u * 1.0, u * 0.35 * k], [hx + dir * u * 0.6, hy - u * 1.7 * k, u * 0.55 * k], [hx + dir * u * 1.5, hy - u * 1.6 * k, u * 0.45 * k], [hx + dir * u * 2.3, hy - u * 0.9 * k, u * 0.12]]); };
/** A tabard over the torso, ending in a point between the legs. */
const tabard = (b, k = 1.7) => { const u = b.unit, x = b.head[0]; return `M${r1(x - u * 0.62)} ${r1(b.shoulderY + u * 0.3)}H${r1(x + u * 0.62)}L${r1(x + u * 0.7)} ${r1(b.hipY + u * k)}L${r1(x)} ${r1(b.hipY + u * (k + 0.4))}L${r1(x - u * 0.7)} ${r1(b.hipY + u * k)}Z`; };
/** A tiny background soldier with helmet, spear and shield, for scale. */
const tinySoldier = (x, gy, h, flip = 1) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.5, armL: [0.3, 1.0, 0.7, 1.6], armR: [0.4, 0.4, 0.7, -0.4] }); const u = b.unit; const t = flip < 0 ? `transform="translate(${2 * x} 0) scale(-1 1)"` : ''; return `<g ${t}>${fig(b)}${path(conHelm(b), SIL)}${stroke(`M${r1(b.hands.R[0])} ${r1(gy)}V${r1(b.hands.R[1] - u * 2.6)}`, Math.max(0.5, u * 0.2))}${circ(b.hands.L[0] - u * 0.1, b.hands.L[1] - u * 0.5, u * 0.8, SIL)}</g>`; };
const banner = (x, top, w, h, fill, extra = '') => path(`M${r1(x)} ${r1(top)}h${r1(w)}v${r1(h)}l${r1(-w / 2)} ${r1(-h * 0.18)}l${r1(-w / 2)} ${r1(h * 0.18)}Z`, fill, extra);

/* ------------------------------------------------------------------ wizards */

/** Wizard, white: a bearded robed wizard in a tall pointed hat stands in a sunlit cathedral nave, his staff planted beside him in one hand and a blazing golden orb of light raised high in the other. */
export function nwizardw() {
  const R = rng(42101);
  const b = biped({ x: 100, ground: 126, h: 72, build: 1.0, robe: 1, armL: [0.7, 1.0, 1.4, 1.4], armR: [0.9, -0.7, 1.2, -2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const st = shaft(b.hands.L, -90, 16, 126 - ly);
  const [tx, ty] = st.top;
  const arch = (cx, w, top) => `M${cx - w / 2} 126V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${cx + w / 2} ${top + w / 2}V126Z`;
  return svg(defs([[0, '#3a2a18'], [0.5, '#a88a58'], [0.85, '#f4dca0'], [1, '#fff4d4']], '#fff2c4'), [
    rect('url(#sky)'),
    path(arch(100, 70, 6), '#fff0c8', 'opacity=".35"'), path(arch(100, 44, 18), '#fff8e0', 'opacity=".45"'),
    path(arch(22, 26, 30) + arch(178, 26, 30), '#ffe8b0', 'opacity=".3"'),
    ...[[50, 10], [150, 10]].map(([px, w]) => path(`M${px - w / 2} 126V14h${w}V126Z`, '#5a4228', 'opacity=".8"') + stroke(`M${px - w / 2 + 1} 126V14`, 0.6, '#ffe0a0', 'opacity=".5"')),
    banner(36, 22, 9, 34, '#e8c070', 'opacity=".85"'), banner(155, 22, 9, 34, '#e8c070', 'opacity=".85"'),
    stroke('M40.5 30l0 18M159.5 30l0 18', 1, '#fff4d0', 'opacity=".7"'),
    beam(100, -6, 100, 126, 10, 34, '#fff4d0', 0.3), beam(60, -6, 84, 126, 4, 14, '#fff4d0', 0.16), beam(140, -6, 116, 126, 4, 14, '#fff4d0', 0.16),
    ground(126, '#4a3620'), stroke('M-6 126H206M20 126L4 140M60 126L52 140M100 126V140M140 126L148 140M180 126L196 140', 0.6, '#f0d090', 'opacity=".45"'),
    pool('halo', 100, 72, 50, '#fff0c0', 0.4), pool('orb', rx, ry - 4, 30, '#fff0b0', 0.95),
    g('filter="url(#rim)"', [path(robeFlare(b), SIL), fig(b), path(sleeve(b, 'L'), SIL), path(sleeve(b, 'R'), SIL), path(beardOf(b, 1.8), SIL), path(wizHat(b, { lean: -0.9 }), SIL), stroke(st.d, 2.2), path(`M${r1(tx - 2.6)} ${r1(ty + 2)}Q${r1(tx)} ${r1(ty - 6)} ${r1(tx + 2.6)} ${r1(ty + 2)}Z`, SIL)]),
    robeLines(b, '#ffe8b0'), stroke(`M${r1(b.head[0] - u * 0.2)} ${r1(b.head[1] + u * 0.9)}l${r1(u * 0.1)} ${r1(u * 1.1)}M${r1(b.head[0] + u * 0.15)} ${r1(b.head[1] + u * 0.9)}l${r1(-u * 0.05)} ${r1(u * 1.2)}`, 0.5, '#ffe8b0', 'opacity=".4"'),
    circ(tx, ty - 1, 1.8, '#fff4c0', 'filter="url(#soft)"'),
    rays(rx, ry - 5, 6, 18, 14, '#fff0b0', 1, 0.8), circ(rx, ry - 5, 5.4, '#ffe890', 'filter="url(#soft)"'), circ(rx, ry - 5, 3.6, '#fffbe8'),
    sparkles(R, 12, 20, 10, 180, 110, '#fffbe8', 1.8), specks(R, 30, 10, 10, 190, 120, '#fff0c0', 0.3, 0.9),
  ]);
}

/** Wizard, blue: a young wizard in a pointed hat stands on a sea cliff at dusk, an open glowing spellbook on one palm while his other hand draws a spiral of seawater up out of the waves. */
export function nwizardu() {
  const R = rng(42102);
  const b = biped({ x: 78, ground: 116, h: 70, build: 0.92, robe: 1, armL: [0.7, 1.1, 0.4, 1.9], armR: [1.2, -0.2, 2.5, -0.9] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const cx = lx + 3, cy = ly - 1;
  const pageL = `M${r1(cx)} ${r1(cy)}L${r1(cx - 9)} ${r1(cy - 3)}L${r1(cx - 9)} ${r1(cy - 10)}L${r1(cx)} ${r1(cy - 7)}Z`, pageR = `M${r1(cx)} ${r1(cy)}L${r1(cx + 9)} ${r1(cy - 3)}L${r1(cx + 9)} ${r1(cy - 10)}L${r1(cx)} ${r1(cy - 7)}Z`;
  const spX = 160, spY = 70;
  return svg(defs([[0, '#0a1838'], [0.5, '#2a5a98'], [0.8, '#8ab0d0'], [1, '#d8e0e8']], '#bfeaff', [lin('sea', [[0, '#3a78b0'], [1, '#0a2040']]), lin('wat', [[0, '#e8f8ff'], [1, '#4aa0e0']])]), [
    rect('url(#sky)'), moon(150, 26, 7, '#e8f4ff', 3),
    path(cloud(40, 30, 30) + cloud(120, 18, 26) + cloud(186, 44, 24), '#4a6a98', 'opacity=".7"'),
    path('M-6 96H206V146H-6Z', 'url(#sea)'),
    ...[100, 106, 113, 121, 130].map((y, i) => stroke(`M${100 + i * 6} ${y}q10 -2 20 0t20 0t20 0t20 0`, 0.7, '#bfeaff', 'opacity=".45"')),
    path('M-6 116H108L118 124L112 132L122 146H-6Z', '#152238'), stroke('M-6 116H108L118 124', 0.8, '#8ac8f0', 'opacity=".7"'),
    path(wave(118, 206, 140, 14, '#2a6aa8'), '#2a6aa8'),
    pool('spiral', spX, spY, 40, '#6ac8ff', 0.6),
    stroke(`M${spX - 6} 132C${spX - 20} 110 ${spX + 18} 100 ${spX + 4} 84C${spX - 10} 70 ${spX + 14} 58 ${spX} 50`, 7, 'url(#wat)', 'opacity=".55"'),
    stroke(`M${spX - 6} 132C${spX - 20} 110 ${spX + 18} 100 ${spX + 4} 84C${spX - 10} 70 ${spX + 14} 58 ${spX} 50`, 2, '#e8f8ff', 'opacity=".9"'),
    vortex(spX, 70, 22, '#bfeaff', 4, 0.8), specks(R, 18, spX - 18, 44, spX + 18, 120, '#e8f8ff', 0.4, 1.3),
    stroke(`M${r1(rx + 2)} ${r1(ry)}Q${r1((rx + spX) / 2)} ${r1(ry - 12)} ${r1(spX - 4)} ${r1(spY)}`, 0.9, '#bfeaff', 'opacity=".7" stroke-dasharray="2 2"'),
    pool('book', cx, cy - 6, 22, '#6ac8ff', 0.8),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.3, 0.25), SIL), fig(b), path(sleeve(b, 'L', 0.8), SIL), path(sleeve(b, 'R', 0.8), SIL), path(wizHat(b, { tall: 2.6, lean: -1.2, brim: 1.15 }), SIL)]),
    path(pageL, '#d8f2ff'), path(pageR, '#d8f2ff'), stroke(pageL + pageR, 0.5, '#ffffff'),
    stroke(`M${r1(cx - 7)} ${r1(cy - 7)}l5 1.6M${r1(cx - 7)} ${r1(cy - 5)}l5 1.6M${r1(cx + 2)} ${r1(cy - 5.4)}l5 -1.6M${r1(cx + 2)} ${r1(cy - 3.4)}l5 -1.6`, 0.45, '#2a6aa8'),
    runes([[cx - 4, cy - 18, 0.5], [cx + 7, cy - 26, 0.45, 12]], '#6ac8ff', '#e8f8ff'),
    pool('hand', rx, ry, 8, '#bfeaff', 0.8), sparkles(R, 8, 110, 10, 196, 90, '#e8f8ff', 1.6),
  ]);
}

/** Wizard, black: a gaunt necromancer in a crooked hat stands in a moonlit swamp among dead trees, raising a skull-topped staff while violet ghost-light coils from his open claw-like hand. */
export function nwizardb() {
  const R = rng(42103);
  const b = biped({ x: 96, ground: 122, h: 74, build: 0.85, robe: 1, armL: [1.0, 0.5, 2.0, 0.2], armR: [0.7, -0.6, 0.9, -1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const st = shaft(b.hands.R, -84, 18, 122 - ry);
  const [tx, ty] = st.top;
  const skull = dot(tx, ty - 3, 4) + `M${r1(tx - 2.6)} ${r1(ty - 1)}h5.2v3.6h-5.2Z`;
  const deadTree = (x, gy, h, dir) => solid(taper([[x, gy, h * 0.12], [x + dir * h * 0.05, gy - h * 0.6, h * 0.07], [x + dir * h * 0.15, gy - h, h * 0.02]]) + taper([[x + dir * h * 0.04, gy - h * 0.5, h * 0.05], [x + dir * h * 0.3, gy - h * 0.72, h * 0.03], [x + dir * h * 0.42, gy - h * 0.7, h * 0.01]]) + taper([[x + dir * h * 0.06, gy - h * 0.7, h * 0.04], [x - dir * h * 0.2, gy - h * 0.88, h * 0.02], [x - dir * h * 0.28, gy - h * 0.86, h * 0.01]]), '#1a1028');
  const claw = [0, 1, 2].map((i) => `M${r1(lx)} ${r1(ly)}q${r1(-2.5)} ${r1(-1 + i * 1.5)} ${r1(-4.2)} ${r1(-2.6 + i * 2.4)}`).join('');
  return svg(defs([[0, '#08040e'], [0.5, '#2a1a48'], [0.85, '#5a3a78'], [1, '#7a5a90']], '#d8b8ff'), [
    rect('url(#sky)'), moon(140, 30, 13, '#efe4ff', 3.5),
    path(cloud(60, 24, 26) + cloud(178, 52, 20), '#3a2a58', 'opacity=".8"'),
    deadTree(20, 112, 64, 1), deadTree(176, 112, 56, -1), deadTree(150, 110, 36, 1),
    ridge(R, 106, 2, 6, '#22163a'),
    path('M-6 112H206V146H-6Z', '#140c22'), path('M10 126Q50 120 80 126T150 124Q180 120 200 128V134H10Z', '#3a2a5a', 'opacity=".7"'),
    stroke('M20 128q14 -2 28 0M120 128q16 -2 32 0', 0.6, '#c8a8f0', 'opacity=".5"'),
    path('M-6 110Q40 102 100 108T206 106V118H-6Z', '#8a6ab0', 'opacity=".18" filter="url(#smoke)"'),
    ...[[40, 116], [160, 118]].map(([x, y]) => path(`M${x - 4} ${y}V${y - 9}a4 4 0 0 1 8 0V${y}Z`, '#1a1028')),
    pool('fog', 96, 120, 50, '#9a7ad0', 0.25), pool('wisp', lx - 10, ly - 4, 24, '#b080ff', 0.75), pool('skull', tx, ty - 3, 20, '#a070f0', 0.7),
    g('filter="url(#rim)"', [path(robeFlare(b, -0.3), SIL), fig(b), path(sleeve(b, 'L', 0.9), SIL), path(sleeve(b, 'R', 0.9), SIL), path(wizHat(b, { tall: 2.5, lean: 1.4, brim: 1.35, droop: 0.35 }), SIL), stroke(st.d, 2), path(skull, SIL), stroke(claw, 1.1)]),
    circ(tx - 1.5, ty - 3.4, 0.9, '#e0c0ff'), circ(tx + 1.5, ty - 3.4, 0.9, '#e0c0ff'),
    stroke(`M${r1(lx - 5)} ${r1(ly - 2)}C${r1(lx - 20)} ${r1(ly - 14)} ${r1(lx - 8)} ${r1(ly - 26)} ${r1(lx - 22)} ${r1(ly - 36)}M${r1(lx - 5)} ${r1(ly)}C${r1(lx - 26)} ${r1(ly + 2)} ${r1(lx - 18)} ${r1(ly - 18)} ${r1(lx - 36)} ${r1(ly - 16)}`, 1.4, '#d8b8ff', 'opacity=".75" filter="url(#soft)"'),
    stroke(`M${r1(lx - 5)} ${r1(ly - 2)}C${r1(lx - 20)} ${r1(ly - 14)} ${r1(lx - 8)} ${r1(ly - 26)} ${r1(lx - 22)} ${r1(ly - 36)}`, 0.6, '#f4e8ff', 'opacity=".9"'),
    circ(b.head[0] - u * 0.18, b.head[1] + u * 0.05, 0.8, '#d8b8ff'), circ(b.head[0] + u * 0.18, b.head[1] + u * 0.05, 0.8, '#d8b8ff'),
    specks(R, 26, 0, 30, 200, 120, '#c8a8ff', 0.3, 1.1), sparkles(R, 6, 20, 10, 180, 60, '#f0e8ff', 1.4),
  ]);
}

/** Wizard, red: a battle wizard in a wind-bent pointed hat braces wide on a volcanic ridge and thrusts both hands forward, hurling a roaring fireball at the sky as lava glows below. */
export function nwizardr() {
  const R = rng(42104);
  const b = biped({ x: 74, ground: 122, h: 74, build: 1.0, stance: 1.5, armL: [-1.1, 0.3, -2.8, 0.4], armR: [1.2, -0.5, 2.6, -1.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const coat = smooth([[b.head[0] - u * 0.8, b.waistY], [b.head[0] - u * 1.6, b.hipY + u * 1.2], [b.head[0] - u * 3.2, b.hipY + u * 2.2, 0], [b.head[0] - u * 0.6, b.hipY + u * 1.4], [b.head[0] + u * 0.6, b.hipY + u * 1.0], [b.head[0] + u * 1.0, b.hipY + u * 1.6, 0], [b.head[0] + u * 0.9, b.waistY]]);
  const fx = rx + 24, fy = ry - 8;
  return svg(defs([[0, '#1a0604'], [0.5, '#7a1c0c'], [0.85, '#e0602a'], [1, '#ffb060']], '#ffd8a0'), [
    rect('url(#sky)'),
    path('M146 100L176 46L186 42L198 50L232 100Z', '#3a120a'), pool('crater', 186, 44, 22, '#ff7a20', 0.8),
    path(flames(R, 4, 180, 194, 48, 6, 12, 3, 5), 'url(#fire)', 'opacity=".9"'),
    path('M188 50Q192 76 184 100', 'none', 'stroke="#ff9030" stroke-width="2" opacity=".8"'),
    path('M170 34q10 -14 30 -12q16 -10 30 4', 'none', 'stroke="#2a0c08" stroke-width="10" opacity=".6" filter="url(#smoke)"'),
    peaks(R, 108, 6, 18, 5, '#4a1a0e'),
    ground(118, '#2a0c08'), path('M90 128Q130 122 206 128V146H90Z', '#ff6a20', 'opacity=".5"'), path('M96 130Q140 126 206 131', 'none', 'stroke="#ffd070" stroke-width="1" opacity=".7"'),
    path('M-6 118L30 114L60 120L100 118L120 126L-6 130Z', '#1a0806'),
    pool('fb0', fx, fy, 50, '#ff6a20', 0.6),
    stroke(`M${r1(rx)} ${r1(ry)}Q${r1(rx + 12)} ${r1(ry - 2)} ${r1(fx - 6)} ${r1(fy + 4)}`, 4, '#ffa040', 'opacity=".5" filter="url(#soft)"'),
    g('filter="url(#rim)"', [path(coat, SIL), fig(b), path(sleeve(b, 'R', 0.7), SIL), path(sleeve(b, 'L', 0.7), SIL), path(wizHat(b, { tall: 2.6, lean: -2.0, brim: 1.2, droop: 0.05 }), SIL)]),
    fireball(R, fx, fy, 12, 'fb'),
    specks(R, 40, 0, 0, 200, 130, '#ffb060', 0.3, 1.2), sparkles(R, 6, 100, 10, 196, 80, '#fff0c0', 1.5),
  ]);
}

/** Wizard, green: an old forest wizard in a wide floppy hat walks a sun-dappled glade, leaning on a living staff that sprouts leaves while a small owl perches on top, a glowing seedling held in his palm. */
export function nwizardg() {
  const R = rng(42105);
  const b = biped({ x: 104, ground: 124, h: 70, build: 1.05, robe: 1, armL: [0.5, 1.1, -0.2, 1.8], armR: [0.9, 0.6, 1.6, 0.7] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const st = shaft(b.hands.R, -86, 22, 124 - ry);
  const [tx, ty] = st.top;
  const gnarl = taper([[st.low[0], st.low[1], 2.4], [rx + 0.4, ry, 2.4], [tx - 1.5, ty + 8, 2.2], [tx + 1, ty + 3, 2.6], [tx - 0.5, ty, 2.2]]);
  const leaf = (x, y, a, s) => `M${r1(x)} ${r1(y)}q${r1(Math.cos(a - 0.5) * s)} ${r1(Math.sin(a - 0.5) * s)} ${r1(Math.cos(a) * s * 1.6)} ${r1(Math.sin(a) * s * 1.6)}q${r1(-Math.cos(a + 0.5) * s)} ${r1(-Math.sin(a + 0.5) * s)} ${r1(-Math.cos(a) * s * 1.6)} ${r1(-Math.sin(a) * s * 1.6)}Z`;
  const ox = tx - 0.5, oy = ty - 1;
  const owl = smooth([[ox - 3.2, oy], [ox - 3.6, oy - 5], [ox - 2.8, oy - 8.5], [ox - 3.2, oy - 11, 0], [ox - 1.2, oy - 9.6], [ox + 1.2, oy - 9.6], [ox + 3.2, oy - 11, 0], [ox + 2.8, oy - 8.5], [ox + 3.6, oy - 5], [ox + 3.2, oy]]) + `M${r1(ox - 1)} ${r1(oy)}l-1 2.6h1.2l0.6 -2.6ZM${r1(ox + 1)} ${r1(oy)}l1 2.6h-1.2l-0.6 -2.6Z`;
  const hatG = (() => { const [hx, hy] = b.head, by = hy - u * 0.25; return smooth([[hx - u * 1.7, by + u * 0.55], [hx - u * 1.0, by - u * 0.15], [hx, by - u * 0.25], [hx + u * 1.0, by - u * 0.15], [hx + u * 1.7, by + u * 0.5], [hx + u * 0.9, by + u * 0.25], [hx, by + u * 0.2], [hx - u * 0.9, by + u * 0.25]]) + smooth([[hx - u * 0.65, by], [hx - u * 0.5, by - u * 1.2], [hx + u * 0.2, by - u * 1.7], [hx + u * 1.3, by - u * 1.3, 0], [hx + u * 0.4, by - u * 1.1], [hx + u * 0.65, by]]); })();
  return svg(defs([[0, '#0c2210'], [0.5, '#2e6a26'], [0.85, '#a8c050'], [1, '#f0e8a0']], '#e8ffb0', [lin('shaft', [[0, '#fff8c0', 0.5], [1, '#fff8c0', 0]])]), [
    rect('url(#sky)'), pool('sun', 120, 20, 70, '#fff4b0', 0.5),
    ...[[8, 80], [30, 96], [176, 90], [196, 76], [56, 70], [150, 68]].map(([x, h]) => pine(x, 118, h, x < 40 || x > 170 ? '#0e2a10' : '#1e4a1e')),
    beam(120, -6, 84, 124, 6, 20, '#fff8c0', 0.2), beam(150, -6, 132, 124, 4, 14, '#fff8c0', 0.15),
    ground(118, '#1a3a12'), path('M-6 124Q60 118 120 122T206 120V146H-6Z', '#102a0c'), grass(R, 118, 132, 50, '#244a18', 3, 7),
    ...[[40, 124, 4], [52, 126, 3], [164, 125, 4.5]].map(([x, y, s]) => path(`M${x - s} ${y - s * 0.7}Q${x} ${y - s * 1.8} ${x + s} ${y - s * 0.7}Z`, '#d8a040') + path(`M${x - s * 0.25} ${y - s * 0.75}h${s * 0.5}V${y}h${-s * 0.5}Z`, '#e8d8a0')),
    pool('glow', 104, 80, 50, '#d8ff90', 0.3), pool('seed', lx, ly - 5, 18, '#c8ff70', 0.9),
    g('filter="url(#rim)"', [path(robeFlare(b, 0.1), SIL), fig(b), path(sleeve(b, 'L', 0.8), SIL), path(sleeve(b, 'R', 0.8), SIL), path(beardOf(b, 2.2, 0.1), SIL), path(hatG, SIL), solid(gnarl), path(owl, SIL), solid([leaf(tx - 1, ty + 6, -2.6, 3), leaf(tx + 1, ty + 3, -0.4, 3.2), leaf(rx, ry - 9, -2.8, 2.6)].join(''))]),
    circ(ox - 1.3, oy - 7, 0.7, '#f0ff90'), circ(ox + 1.3, oy - 7, 0.7, '#f0ff90'),
    stroke(`M${r1(lx)} ${r1(ly - 2)}v-6`, 0.7, '#c8ff70'), path(`M${r1(lx)} ${r1(ly - 7)}q-4 -1 -4 -4q3 0 4 4Zm0 -1q4 -1 4 -4q-3 0 -4 4Z`, '#e8ffa0'),
    specks(R, 30, 10, 20, 190, 120, '#e8ff90', 0.4, 1.2), sparkles(R, 6, 60, 40, 150, 100, '#ffffd0', 1.4),
  ]);
}

/** Wizard, multicolor: a wizard in a pointed hat stands on a rock where an icy blue sky meets a burning red one, arms flung wide, frost crystals swirling from one hand and flame from the other. */
export function nwizardm() {
  const R = rng(42106);
  const b = biped({ x: 100, ground: 120, h: 70, build: 1.0, robe: 1, armL: [1.2, -0.3, 2.4, -1.0], armR: [1.2, -0.3, 2.4, -1.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const shard = (x, y, a, s) => `M${r1(x + Math.cos(a) * s)} ${r1(y + Math.sin(a) * s)}L${r1(x + Math.cos(a + 1.6) * s * 0.3)} ${r1(y + Math.sin(a + 1.6) * s * 0.3)}L${r1(x - Math.cos(a) * s * 0.5)} ${r1(y - Math.sin(a) * s * 0.5)}L${r1(x + Math.cos(a - 1.6) * s * 0.3)} ${r1(y + Math.sin(a - 1.6) * s * 0.3)}Z`;
  const shards = [[-12, -8, -2.6, 7], [-22, 2, 3.0, 6], [-8, -20, -2.0, 6], [-28, -14, -2.8, 5], [-16, 14, 2.6, 4.5], [-4, 9, 2.2, 4], [-32, 6, 3.1, 4]].map(([dx, dy, a, s]) => shard(lx + dx, ly + dy, a, s)).join('');
  return svg(defs([[0, '#140a1a'], [1, '#2a1a24']], '#fff0e0', [lin('split', [[0, '#1a4a90'], [0.42, '#6aa8e0'], [0.58, '#f08040'], [1, '#8a1a0c']], 1, 0), lin('vig', [[0, '#000', 0.5], [0.4, '#000', 0], [1, '#000', 0.2]])]), [
    rect('url(#split)'), rect('url(#vig)'),
    path(cloud(30, 30, 30) + cloud(64, 16, 20), '#bfe4ff', 'opacity=".5"'), path('M120 40q14 -14 34 -8q16 -12 34 2', 'none', 'stroke="#4a1208" stroke-width="10" opacity=".5" filter="url(#smoke)"'),
    peaks(R, 108, 10, 30, 3, '#2a4a78'), path('M-6 70L10 60L22 70L34 54L50 70', 'none', 'stroke="#e8f8ff" stroke-width="1.4" opacity=".6"'),
    `<g transform="translate(0 0)">${path('M110 108L140 76L156 84L176 62L206 90V146H110Z', '#4a120a')}</g>`, path(flames(R, 6, 130, 200, 96, 8, 20, 4, 8), 'url(#fire)', 'opacity=".7"'),
    path('M-6 108H206V146H-6Z', '#1a1418'), path('M-6 108H100V146H-6Z', '#1a2a40', 'opacity=".6"'), path('M100 108H206V146H100Z', '#3a120a', 'opacity=".6"'),
    path('M70 122L78 112L90 108H112L124 112L132 122Z', '#0e0c10'),
    pool('ice', lx - 10, ly - 4, 36, '#8ad8ff', 0.75), pool('fireP', rx + 10, ry - 4, 36, '#ff7a20', 0.75), pool('hero', 100, 70, 40, '#fff0e0', 0.2),
    g('filter="url(#rim)"', [path(cape(b, 1, 0.8, 0.1), SIL), fig(b), path(sleeve(b, 'L', 0.8), SIL), path(sleeve(b, 'R', 0.8), SIL), path(beardOf(b, 1.3), SIL), path(wizHat(b, { tall: 2.7, lean: 0.7 }), SIL)]),
    path(shards, '#e8f8ff'), path(shards, '#8ad8ff', 'filter="url(#soft)" opacity=".7"'), specks(R, 16, lx - 34, ly - 26, lx - 2, ly + 16, '#ffffff', 0.4, 1.1),
    vortex(lx - 12, ly - 4, 14, '#bfeaff', 3, 0.7),
    fireball(R, rx + 10, ry - 6, 8, 'fbm'), path(flames(R, 4, rx + 12, rx + 30, ry + 8, 6, 12, 2, 4), 'url(#fire)', 'opacity=".8"'),
    specks(R, 18, 120, 10, 200, 110, '#ffb060', 0.3, 1.0), sparkles(R, 6, 0, 10, 90, 90, '#e8f8ff', 1.5),
  ]);
}

/* ------------------------------------------------------------------ soldiers */

/** Soldier, white: a shield-bearing footsoldier in a conical nasal helm and tabard guards a castle gate at dawn, kite shield braced on one arm and spear planted upright, a column of comrades and gold banners behind. */
export function nsoldierw() {
  const R = rng(42201);
  const b = hero(98, 126, 76, { build: 1.15, stance: 0.9, armL: [0.4, 1.1, -0.3, 1.6], armR: [0.6, 0.9, 1.0, 0.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.R, -90, 30, 126 - ry - 1);
  const sh = kite(lx - 1, ly - 15, 22, 34);
  const emb = [lx - 1, ly - 4];
  return svg(defs([[0, '#3a3a5a'], [0.45, '#b08860'], [0.8, '#f4d498'], [1, '#fff0c8']], '#fff2c4'), [
    rect('url(#sky)'), pool('sun', 150, 96, 80, '#fff0b0', 0.6), circ(150, 96, 14, '#fff6d8', 'filter="url(#soft)"'),
    rays(150, 96, 18, 110, 22, '#fff0c0', 1, 0.25),
    path('M120 106V44h10v-6h4v6h6v-6h4v6h6v-6h4v6h6V106ZM-6 106V58h8v-5h4v5h6v-5h4v5h6v-5h4v5h6V106Z', '#6a5038', 'opacity=".85"'),
    path('M28 106V80a10 10 0 0 1 20 0V106Z', '#2a1e14', 'opacity=".9"'),
    banner(126, 46, 8, 28, '#f0c870'), banner(10, 60, 8, 26, '#f0c870'), path(sparkle(130, 56, 3) + sparkle(14, 70, 3), '#fff8e0'),
    ridge(R, 106, 2, 6, '#7a6040'), ground(112, '#5a4428'), path('M-6 126Q60 120 100 124T206 122V146H-6Z', '#3a2a18'),
    stroke('M40 114H200', 0.6, '#ffe0a0', 'opacity=".4"'),
    ...[150, 160, 170, 180, 190].map((x, i) => tinySoldier(x, 113 + (i % 2), 15 - (i % 2))),
    pool('hero', 98, 80, 44, '#fff0c0', 0.3),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.8, 0.1), SIL), fig(b), path(tabard(b), SIL), path(pauldrons(b, 0.5), SIL), path(conHelm(b), SIL), stroke(sp.d, 2), path(spearHead(sp, 8, 2.6), SIL), path(sh, SIL)]),
    path(`M${r1(emb[0])} ${r1(emb[1] - 9)}L${r1(emb[0] + 1.6)} ${r1(emb[1] - 1.6)}L${r1(emb[0] + 8)} ${r1(emb[1])}L${r1(emb[0] + 1.6)} ${r1(emb[1] + 1.6)}L${r1(emb[0])} ${r1(emb[1] + 10)}L${r1(emb[0] - 1.6)} ${r1(emb[1] + 1.6)}L${r1(emb[0] - 8)} ${r1(emb[1])}L${r1(emb[0] - 1.6)} ${r1(emb[1] - 1.6)}Z`, '#ffd870'),
    stroke(sh, 0.7, '#ffe8a0', 'opacity=".7"'),
    stroke(`M${r1(b.head[0] - u * 0.5)} ${r1(b.head[1] - u * 0.05)}h${r1(u * 0.2)}M${r1(b.head[0] + u * 0.3)} ${r1(b.head[1] - u * 0.05)}h${r1(u * 0.2)}`, 0.7, '#ffe8a0'),
    pool('tip', sp.top[0], sp.top[1] - 4, 8, '#fff4c0', 0.9), sparkles(R, 10, 10, 10, 190, 100, '#fffbe8', 1.6),
  ]);
}

/** Soldier, blue: a harbor sentry in a cloak and kettle helm stands watch on a stormy seawall, halberd planted, shading his eyes as the lighthouse beam sweeps over the waves. */
export function nsoldieru() {
  const R = rng(42202);
  const b = hero(72, 112, 70, { build: 1.1, stance: 0.8, armL: [1.0, -0.4, 0.35, -1.0], armR: [0.6, 0.9, 1.1, 0.6] });
  const u = b.unit, [rx, ry] = b.hands.R;
  const hb = shaft(b.hands.R, -90, 22, 112 - ry - 1);
  const [tx, ty] = hb.top;
  const axe = `M${r1(tx)} ${r1(ty + 4)}Q${r1(tx + 8)} ${r1(ty + 2)} ${r1(tx + 9)} ${r1(ty + 9)}Q${r1(tx + 7)} ${r1(ty + 14)} ${r1(tx)} ${r1(ty + 13)}ZM${r1(tx)} ${r1(ty + 6)}l-4 2l4 2Z` + `M${r1(tx - 1.2)} ${r1(ty + 4)}L${r1(tx)} ${r1(ty - 6)}L${r1(tx + 1.2)} ${r1(ty + 4)}Z`;
  const shieldBack = `M${r1(b.head[0] - u * 2.0)} ${r1(b.shoulderY + u * 1.6)}a${r1(u * 1.1)} ${r1(u * 1.1)} 0 1 0 ${r1(u * 2.2)} 0a${r1(u * 1.1)} ${r1(u * 1.1)} 0 1 0 ${r1(-u * 2.2)} 0Z`;
  return svg(defs([[0, '#06102a'], [0.5, '#1e4a80'], [0.85, '#5a8ab8'], [1, '#a8c8e0']], '#bfeaff', [lin('sea', [[0, '#2a6aa8'], [1, '#081830']]), lin('lb', [[0, '#fff8d8', 0.6], [1, '#fff8d8', 0]], 1, 0)]), [
    rect('url(#sky)'), path(cloud(40, 22, 36) + cloud(110, 14, 30) + cloud(180, 30, 32), '#2a4a78', 'opacity=".8"'),
    zapBolt(R, 34, 26, 22, 60),
    path('M160 92V46l3 -4h8l3 4V92Z', '#18284a'), path('M159 46h18v-4h-18Z', '#0e1a30'), pool('lamp', 167, 38, 22, '#fff4c0', 0.95), circ(167, 38, 3.4, '#fffbe8'),
    path('M167 38L0 20L0 54Z', 'url(#lb)', 'opacity=".55"'),
    path('M-6 96H206V146H-6Z', 'url(#sea)'), path(wave(100, 206, 100, 12, '#3a7ab8'), '#3a7ab8', 'opacity=".8"'), path(wave(140, 206, 112, 18, '#2a6aa8'), '#2a6aa8'),
    ...[102, 108, 116].map((y, i) => stroke(`M${110 + i * 8} ${y}q8 -2 16 0t16 0t16 0`, 0.7, '#d8f0ff', 'opacity=".5"')),
    specks(R, 30, 120, 90, 206, 120, '#e8f8ff', 0.4, 1.2),
    path('M-6 112H130V146H-6Z', '#1a2638'), stroke('M-6 112H130', 1, '#8ac8f0', 'opacity=".6"'), stroke('M10 112V146M40 112V146M70 112V146M100 112V146M-6 124H130', 0.5, '#6a98c0', 'opacity=".35"'),
    path('M120 104h10v8h-10Z', '#1a2638'),
    pool('hero', 72, 70, 40, '#bfeaff', 0.25),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.4, 0.35), SIL), path(shieldBack, SIL), fig(b), path(pauldrons(b, 0.45), SIL), path(kettle(b), SIL), stroke(hb.d, 1.9), path(axe, SIL)]),
    stroke(`M${r1(b.head[0] - u * 2.0)} ${r1(b.shoulderY + u * 1.6)}h${r1(u * 0.6)}`, 0.6, '#bfeaff', 'opacity=".5"'),
    ...Array.from({ length: 40 }, () => { const x = between(R, 0, 200), y = between(R, 0, 120); return stroke(`M${r1(x)} ${r1(y)}l-2 6`, 0.4, '#bfe0ff', 'opacity=".35"'); }),
  ]);
}
const zapBolt = (R, x, y, len, n) => { let d = `M${x} ${y}`, cx = x, cy = y; for (let i = 0; i < 5; i++) { cx += between(R, -6, 6); cy += len / 4; d += `L${r1(cx)} ${r1(cy)}`; } return stroke(d, 3, '#8ac8ff', 'opacity=".5" filter="url(#glow)"') + stroke(d, 0.9, '#f4faff'); };

/** Soldier, black: a weary soldier in a battered great helm stands alone on a moonlit battlefield, both hands resting on the pommel of his planted sword, a torn banner and broken spears around him and crows overhead. */
export function nsoldierb() {
  const R = rng(42203);
  const b = hero(100, 124, 74, { build: 1.2, stance: 0.9, armL: [0.2, 1.2, -0.75, 2.0], armR: [0.2, 1.2, -0.75, 2.0] });
  const u = b.unit, [lx, ly] = b.hands.L, [hx, hy] = b.head;
  const gx = b.head[0], gyH = ly + 1;
  const sword = `M${r1(gx - 1.6)} ${r1(gyH + 2)}L${r1(gx - 1.2)} 124L${r1(gx)} 127L${r1(gx + 1.2)} 124L${r1(gx + 1.6)} ${r1(gyH + 2)}Z` + `M${r1(gx - 7)} ${r1(gyH + 1.2)}h14v2h-14Z` + `M${r1(gx - 0.8)} ${r1(gyH - 6)}h1.6v7h-1.6Z` + dot(gx, gyH - 6.5, 1.6);
  const greatHelm = `M${r1(hx - u * 0.64)} ${r1(hy + u * 0.7)}V${r1(hy - u * 0.4)}Q${r1(hx - u * 0.6)} ${r1(hy - u * 0.95)} ${r1(hx)} ${r1(hy - u * 0.98)}Q${r1(hx + u * 0.6)} ${r1(hy - u * 0.95)} ${r1(hx + u * 0.64)} ${r1(hy - u * 0.4)}V${r1(hy + u * 0.7)}Z`;
  const crow = (x, y, s, f = 1) => `<g transform="translate(${x} ${y}) scale(${s * f} ${s})">${path('M-6 0Q-3 -4 0 -1Q3 -4 6 0Q3 -1.6 1 0.6L3 2L0 1.4L-1 2.6L-1 0.6Q-3 -1 -6 0ZM0 -1l2.4 -1l-1.2 1.6Z', '#140c1e')}</g>`;
  const pole = 'M42 124L48 62';
  return svg(defs([[0, '#06040c'], [0.5, '#22183a'], [0.85, '#4a3a68'], [1, '#6a5a80']], '#d8c8ff'), [
    rect('url(#sky)'), moon(150, 34, 15, '#ece4ff', 3.4), path(cloud(110, 50, 24) + cloud(40, 20, 28), '#2a2048', 'opacity=".8"'),
    crow(130, 24, 1.1), crow(150, 14, 0.8, -1), crow(172, 28, 0.9),
    ridge(R, 104, 3, 6, '#1e1630'), ground(112, '#140e22'), path('M-6 124Q60 118 100 122T206 120V146H-6Z', '#0c0816'),
    path('M-6 112Q50 106 100 110T206 108V120H-6Z', '#8a7ab0', 'opacity=".15" filter="url(#smoke)"'),
    ...[[150, 122, 12], [164, 120, 8], [176, 124, 14], [24, 122, 10]].map(([x, y, s]) => path(`M${x - s * 0.08} ${y}l${r1(s * 0.3)} ${r1(-s)}l${r1(s * 0.16)} 0.6l${r1(-s * 0.3)} ${r1(s)}Z`, '#1a1228')),
    path('M150 118a4 2 0 0 1 10 0Z', '#1a1228'), path('M178 120l8 -10l3 2l-8 10Z', '#1a1228'),
    stroke(pole, 1.6, '#1a1228'), path('M48 62L72 64L66 70L74 76L60 78L54 74L50 80L46 72Z', '#4a2a5a'), stroke('M48 62L72 64L66 70L74 76L60 78L54 74L50 80', 0.6, '#c8a8f0', 'opacity=".6"'),
    pool('hero', 100, 80, 44, '#a890e0', 0.35), pool('mn', 100, 100, 30, '#c8b8ff', 0.2),
    g('filter="url(#rim)"', [path(cape(b, 1, 0.6, 0), SIL), fig(b), path(tabard(b, 1.5), SIL), path(pauldrons(b, 0.7), SIL), path(greatHelm, SIL), path(sword, SIL)]),
    stroke(`M${r1(hx - u * 0.48)} ${r1(hy - u * 0.1)}h${r1(u * 0.96)}`, 0.8, '#d8c8ff'), stroke(`M${r1(hx)} ${r1(hy)}v${r1(u * 0.5)}`, 0.5, '#d8c8ff', 'opacity=".6"'),
    stroke(`M${r1(gx)} ${r1(gyH + 5)}V122`, 0.8, '#efe8ff', 'opacity=".9"'), stroke(`M${r1(gx - 7)} ${r1(gyH + 1.2)}h14`, 0.6, '#efe8ff', 'opacity=".8"'), circ(gx, gyH - 6.5, 0.9, '#efe8ff'),
    specks(R, 24, 0, 40, 200, 120, '#c8b8ff', 0.3, 0.9), sparkles(R, 6, 10, 6, 190, 50, '#f0ecff', 1.2),
  ]);
}

/** Soldier, red: a shouting footsoldier in a plumed helm charges out of a burning fortress, sword raised high and round shield thrust forward, embers flying around him. */
export function nsoldierr() {
  const R = rng(42204);
  const b = hero(96, 124, 74, { build: 1.1, stance: 1.7, armL: [1.0, 0.5, 2.0, 0.4], armR: [0.5, -1.0, 0.0, -2.3] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sw = blade(rx, ry - 1, -110, 30, 3), a = (-110 * Math.PI) / 180, tip = [rx + Math.cos(a) * 30, ry - 1 + Math.sin(a) * 30];
  const guardD = `M${r1(rx - 5)} ${r1(ry - 1)}h10v2h-10Z`;
  const shieldD = `M${r1(lx + 2)} ${r1(ly - 1)}m${r1(-u * 1.15)} 0a${r1(u * 1.15)} ${r1(u * 1.25)} 0 1 0 ${r1(u * 2.3)} 0a${r1(u * 1.15)} ${r1(u * 1.25)} 0 1 0 ${r1(-u * 2.3)} 0Z`;
  return svg(defs([[0, '#1a0604'], [0.5, '#8a2410'], [0.85, '#e8702a'], [1, '#ffc070']], '#ffd8a0'), [
    rect('url(#sky)'),
    path('M-6 112V40h10v-6h5v6h6v-6h5v6h10V112ZM120 112V50h12v-6h5v6h6v-6h5v6h12v-6h5v6h12V112Z', '#3a120a'),
    path('M140 112V20l10 -10l10 10V112Z', '#2a0c08'),
    pool('f1', 20, 60, 40, '#ff6a20', 0.6), pool('f2', 160, 40, 50, '#ff6a20', 0.6),
    path(flames(R, 6, -4, 40, 44, 10, 26, 5, 10) + flames(R, 8, 122, 196, 54, 10, 30, 5, 10) + flames(R, 3, 142, 158, 22, 10, 22, 4, 7), 'url(#fire)', 'opacity=".9"'),
    path('M10 34q10 -24 30 -20q20 -16 40 -4M150 20q10 -14 30 -10', 'none', 'stroke="#2a0a06" stroke-width="10" opacity=".55" filter="url(#smoke)"'),
    ground(112, '#3a140a'), path('M-6 124Q60 116 120 122T206 118V146H-6Z', '#200a06'),
    ...[20, 50, 160, 186].map((x, i) => tinySoldierR(x, 113 + (i % 2), 14)),
    pool('hero', 96, 76, 44, '#ffa050', 0.3),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.9, 0.5), SIL), path(plume(b, -1, 0.75), SIL), fig(b), path(tabard(b, 1.4), SIL), path(pauldrons(b, 0.55), SIL), path(helmOf(b), SIL), path(guardD, SIL), path(shieldD, SIL)]),
    path(sw, '#ffd890', 'filter="url(#glow)" opacity=".7"'), path(sw, '#fff0d0'),
    stroke(shieldD, 0.7, '#ffc070', 'opacity=".7"'), circ(lx + 2, ly - 1, u * 0.3, '#ffc070'),
    stroke(`M${r1(b.head[0] - u * 0.45)} ${r1(b.head[1] - u * 0.05)}h${r1(u * 0.9)}`, 0.7, '#ffd8a0'),
    pool('tip', tip[0], tip[1], 10, '#fff0c0', 0.8),
    specks(R, 60, 0, 0, 200, 130, '#ffb060', 0.3, 1.3), sparkles(R, 5, 80, 10, 196, 60, '#fff0c0', 1.4),
  ]);
}
const tinySoldierR = (x, gy, h) => tinySoldier(x, gy, h, x > 100 ? -1 : 1);

/** Soldier, green: a frontier guard in a leather cap with a round wooden shield stands ready at a log palisade in a deep forest, spear lowered and pointing forward, a watchtower and pines behind. */
export function nsoldierg() {
  const R = rng(42205);
  const b = hero(92, 124, 72, { build: 1.1, stance: 1.3, armL: [0.6, 1.0, 0.0, 1.6], armR: [1.0, 0.6, 2.1, 0.5] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const sp = shaft(b.hands.R, -12, 36, 22);
  const shieldD = `M${r1(lx - 2)} ${r1(ly - 4)}m${r1(-u * 1.25)} 0a${r1(u * 1.25)} ${r1(u * 1.25)} 0 1 0 ${r1(u * 2.5)} 0a${r1(u * 1.25)} ${r1(u * 1.25)} 0 1 0 ${r1(-u * 2.5)} 0Z`;
  const cap = (() => { const [hx, hy] = b.head; return `M${r1(hx - u * 0.62)} ${r1(hy + u * 0.1)}Q${r1(hx - u * 0.62)} ${r1(hy - u * 0.9)} ${r1(hx)} ${r1(hy - u * 0.9)}Q${r1(hx + u * 0.62)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.62)} ${r1(hy + u * 0.1)}L${r1(hx + u * 0.75)} ${r1(hy + u * 0.15)}H${r1(hx - u * 0.75)}Z`; })();
  let logs = ''; for (let i = 0; i < 14; i++) { const x = 118 + i * 6.4, top = 82 + (i % 3) * 3; logs += `M${r1(x)} 118V${top + 4}L${r1(x + 2.9)} ${top}L${r1(x + 5.8)} ${top + 4}V118Z`; }
  const tower = 'M150 82V40h-4l14 -12l14 12h-4V82ZM148 52h24v4h-24Z';
  const quiver = '';
  return svg(defs([[0, '#0a1a0c'], [0.5, '#2a5a22'], [0.85, '#90b050'], [1, '#e0e0a0']], '#e8ffb0'), [
    rect('url(#sky)'), pool('sun', 50, 40, 60, '#fff4b0', 0.45),
    ...[[6, 92], [24, 80], [40, 100], [62, 74], [196, 96], [110, 70]].map(([x, h]) => pine(x, 118, h, x < 50 || x > 180 ? '#0c240e' : '#1a3e18')),
    beam(50, -6, 70, 124, 6, 20, '#fff8c0', 0.18),
    path(tower, '#20381a'), path('M156 46h8v5h-8Z', '#ffd070', 'opacity=".8"'),
    path(logs, '#2a4020'), stroke('M118 96H208M118 108H208', 1.2, '#1a2a14'),
    ground(118, '#1c3a14'), path('M-6 126Q60 118 120 124T206 120V146H-6Z', '#0e260a'), grass(R, 118, 134, 60, '#2a5018', 3, 8),
    pool('hero', 92, 78, 44, '#e8ff90', 0.25),
    g('filter="url(#rim)"', [fig(b), path(tabard(b, 1.3), SIL), path(pauldrons(b, 0.4), SIL), path(cap, SIL), stroke(sp.d, 2), path(spearHead(sp, 8, 2.4), SIL), path(shieldD, SIL)]),
    stroke(shieldD, 0.6, '#d8f0a0', 'opacity=".55"'), stroke(`M${r1(lx - 2 - u * 1.1)} ${r1(ly - 4)}h${r1(u * 2.2)}M${r1(lx - 2)} ${r1(ly - 4 - u * 1.1)}v${r1(u * 2.2)}`, 0.5, '#d8f0a0', 'opacity=".4"'),
    circ(lx - 2, ly - 4, u * 0.3, '#d8f0a0', 'opacity=".8"'),
    pool('tip', sp.top[0] + 4, sp.top[1], 8, '#f8ffc0', 0.8),
    specks(R, 30, 0, 20, 200, 120, '#e8ff90', 0.4, 1.2), sparkles(R, 5, 20, 20, 120, 90, '#ffffd0', 1.3), quiver,
  ]);
}

/** Soldier, multicolor: a standard-bearer in a crested helm plants a great banner of gold and red on a hilltop where golden dawn meets the fire of a burning battlefield, his sword drawn low in his other hand. */
export function nsoldierm() {
  const R = rng(42206);
  const b = hero(96, 120, 72, { build: 1.15, stance: 1.0, armL: [0.7, 1.0, 1.1, 1.9], armR: [0.6, -0.6, 0.7, -1.4] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const pole = shaft(b.hands.R, -88, 36, 120 - ry);
  const [px, py] = pole.top;
  const cloth = (x, y) => smooth([[x, y + 1], [x + 16, y - 2], [x + 30, y + 2], [x + 44, y - 1, 0], [x + 38, y + 10], [x + 46, y + 22, 0], [x + 30, y + 21], [x + 16, y + 25], [x, y + 22]]);
  const sw = blade(lx, ly, 110, 22, 2.4);
  const crestH = (() => { const [hx, hy] = b.head; return `M${r1(hx - u * 0.6)} ${r1(hy + u * 0.6)}V${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 1.1)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.3)}V${r1(hy + u * 0.6)}Z` + taper([[hx - u * 0.6, hy - u * 0.6, u * 0.2], [hx, hy - u * 1.25, u * 0.45], [hx + u * 0.7, hy - u * 0.75, u * 0.2]]); })();
  return svg(defs([[0, '#1a1006'], [1, '#2a0c08']], '#fff0c8', [lin('split', [[0, '#f8e0a0'], [0.4, '#e8b060'], [0.62, '#d0502a'], [1, '#5a0e08']], 1, 0), lin('vig', [[0, '#1a0a04', 0.55], [0.5, '#000', 0], [1, '#000', 0.25]]), lin('flag', [[0, '#ffd870'], [0.48, '#f0b040'], [0.52, '#d0301c'], [1, '#8a120c']], 1, 0)]), [
    rect('url(#split)'), rect('url(#vig)'),
    pool('sun', 20, 92, 70, '#fff4c0', 0.7), circ(20, 92, 12, '#fffbe0', 'filter="url(#soft)"'), rays(20, 92, 16, 90, 18, '#fff4c0', 1, 0.25),
    path('M120 30q14 -14 34 -8q16 -12 34 2', 'none', 'stroke="#3a0c06" stroke-width="12" opacity=".5" filter="url(#smoke)"'),
    ridge(R, 104, 3, 6, '#6a3418'), path(flames(R, 8, 130, 204, 106, 6, 18, 4, 8), 'url(#fire)', 'opacity=".8"'), pool('bf', 170, 100, 40, '#ff6a20', 0.45),
    troop(R, 6, 70, 108, 7, '#4a3018'),
    path('M-6 146V124Q40 112 96 110Q150 112 206 126V146Z', '#2a1a10'), path('M30 120Q70 112 96 111Q126 112 160 120', 'none', 'stroke="#ffd890" stroke-width=".8" opacity=".5"'),
    pool('flagG', px + 22, py + 12, 34, '#ffe0a0', 0.4),
    g('filter="url(#rim)"', [path(cape(b, 1, 1.0, 0.2), SIL), fig(b), path(tabard(b, 1.5), SIL), path(pauldrons(b, 0.55), SIL), path(crestH, SIL), stroke(pole.d, 2), path(`M${r1(px)} ${r1(py - 5)}l2 5h-4Z`, SIL), path(sw, SIL)]),
    path(cloth(px + 1, py + 2), 'url(#flag)'), stroke(cloth(px + 1, py + 2), 0.6, '#fff0c8', 'opacity=".7"'),
    path(sparkle(px + 15, py + 12, 5), '#fff8e0'), circ(px + 31, py + 11, 3.2, 'none', 'stroke="#ffd870" stroke-width="1.1"'),
    stroke(`M${r1(b.head[0] - u * 0.45)} ${r1(b.head[1] - u * 0.05)}h${r1(u * 0.9)}`, 0.7, '#fff0c8'),
    specks(R, 24, 110, 10, 200, 110, '#ffb060', 0.3, 1.1), sparkles(R, 6, 0, 10, 90, 90, '#fffbe8', 1.5),
  ]);
}
