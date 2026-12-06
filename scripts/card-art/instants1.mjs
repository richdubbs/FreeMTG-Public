// Instants, part 1: white, blue and black, one scene per cost (0-8). Bigger costs show bigger effects.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, pine, specks, smooth, rimFilter, rng, between, r1, shadow, eye, moon, grip, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, dome, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const skyW = () => lin('sky', [[0, '#14204a'], [0.55, '#5a5a7a'], [1, '#c8a878']]);
const skyU = () => lin('sky', [[0, '#081430'], [0.55, '#2a5a8a'], [1, '#8ac0d8']]);
const skyB = () => lin('sky', [[0, '#06040a'], [0.55, '#2a1430'], [1, '#5a3a4a']]);
const defsW = () => [skyW(), rimFilter('rim', '#fff8e0', 0, -1), blur('soft', 1.4), blur('glow', 2.4), lin('holy', [[0, '#ffffff'], [1, '#ffe8a0', 0]], 0, 1)];
const defsU = () => [skyU(), rimFilter('rim', '#c8e8ff', 0, -1), blur('soft', 1.4), blur('glow', 2.4)];
const defsB = () => [skyB(), rimFilter('rim', '#d8b0ff', 0, -1), blur('soft', 1.4), blur('glow', 2.4)];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const arrow = (x, y, deg, len = 14, col = SIL) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)})"><path d="M0 0H${-len}" stroke="${col}" stroke-width="1.1"/><path d="M0 0l-4 -2.4v4.8Z" fill="${col}"/><path d="M${-len} 0l-3 -2.6M${-len} 0l-3 2.6M${-len + 2} 0l-3 -2.6M${-len + 2} 0l-3 2.6" stroke="${col}" stroke-width=".7"/></g>`;
const plume = (b) => { const u = b.unit, [hx, hy] = b.head; return `M${r1(hx)} ${r1(hy - u * 0.9)}c-2 -6 -10 -8 -16 -2c5 -1 10 0 14 4Z`; };
const horse = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${path(smooth([[0, 0], [6, -10], [16, -16], [28, -14], [32, -6], [26, 2], [12, 4]]) + taper([[6, -10, 7], [-2, -22, 5], [-4, -26, 4]]) + 'M-4 -28L-12 -26L-14 -22L-6 -22L-2 -24ZM-4 -28l1 -4 2 4Z' + taper([[4, -6, 4], [-6, -10, 3], [-10, -4, 2]]) + taper([[8, -4, 4], [-2, -4, 3], [-6, 2, 2]]) + taper([[24, 0, 5], [26, 10, 3.4], [24, 18, 2.6]]) + taper([[30, -2, 5], [34, 10, 3.4], [34, 18, 2.6]]) + taper([[32, -8, 2.4], [40, -2, 1.8], [42, 8, 1]]) + taper([[16, -16, 5], [14, -26, 4]]) + 'M14 -33a3 3 0 1 0 .01 0', SIL)}${stroke('M12 -22L26 -42', 1, SIL)}</g>`;
const skull = (x, y, s, fill, holes) => path(`M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`, fill) + `<g fill="${holes}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y)}" rx="${r1(1.8 * s)}" ry="${r1(2.2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y)}" rx="${r1(1.8 * s)}" ry="${r1(2.2 * s)}"/><path d="M${r1(x)} ${r1(y + 2 * s)}l${r1(-1 * s)} ${r1(1.8 * s)}h${r1(2 * s)}Z"/></g>` + path(`M${r1(x - 3 * s)} ${r1(y + 4 * s)}v${r1(1.4 * s)}M${r1(x - 1 * s)} ${r1(y + 4 * s)}v${r1(1.4 * s)}M${r1(x + 1 * s)} ${r1(y + 4 * s)}v${r1(1.4 * s)}M${r1(x + 3 * s)} ${r1(y + 4 * s)}v${r1(1.4 * s)}`, 'none', `stroke="${holes}" stroke-width="${r1(0.5 * s)}"`);

const claw = (x, y, deg, len = 5) => [-2, -1, 0, 1, 2].map((k) => { const a = ((deg + k * 22) * Math.PI) / 180; return `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * len)} ${r1(Math.sin(a) * len)}`; }).join('');
const rearer = (x, y, s) => `<g transform="translate(${x} ${y}) rotate(-30) scale(${s})">${solid(smooth([[0, 0], [6, -10], [16, -16], [28, -14], [32, -6], [26, 2], [12, 4]]) + taper([[28, -10, 7], [36, -22, 5], [38, -28, 4]]) + 'M36 -30L46 -30L48 -26L40 -24L36 -26Z' + taper([[26, -2, 4], [34, 4, 3], [42, 0, 2]]) + taper([[22, 0, 4], [30, 8, 3], [38, 6, 2]]) + taper([[4, 0, 5], [0, 12, 3.4], [2, 22, 2.6]]) + taper([[10, 2, 5], [8, 14, 3.4], [12, 22, 2.6]]) + taper([[2, -6, 3], [-8, 0, 2], [-12, 10, 1]]) + 'M34 -30l2 -6 2 5Z', SIL)}</g>`;

const rider = (x, y, s, sword = true) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(taper([[14, -14, 5], [13, -24, 4.4], [12, -28, 3.6]]) + 'M12 -35a3.6 3.6 0 1 0 .01 0Z' + taper([[13, -26, 2.4], [6, -32, 2], [2, -40, 1.6]]) + taper([[14, -14, 3], [8, -8, 2.4], [8, 0, 2]]), SIL)}${sword ? stroke('M2 -40L-6 -54', 1.4, SIL) : ''}</g>`;

/* ------------------------------------------------------------------ white */

/** W instant 0: a single prayer candle glowing on a temple step. */
export function iw0() {
  const R = rng(50000);
  return svg(defsW(), [
    rect('url(#sky)'), path('M40 146V60h16v86ZM144 146V60h16v86ZM36 60h24v-6H36ZM140 60h24v-6h-24Z', '#c8b898'),
    ground(118, '#a89878'), path('M60 118h80v6H60ZM70 112h60v6H70Z', '#c8b898'),
    path('M96 112V92h8v20Z', '#f8f0e0'), pool('c', 100, 86, 30, '#fff0a0', 0.9), path('M100 92c-3 -4 -2 -9 0 -12c2 3 3 8 0 12Z', '#ffd060'),
    sparkles(R, 8, 70, 50, 130, 100, '#fff8e0', 2),
  ]);
}

/** W instant 1: a soldier with a disc of light strapped to his forearm, an archer at full draw whose arrow glances off it in a spark. */
export function iw1() {
  const R = rng(50001);
  const b = biped({ x: 66, ground: 124, h: 62, build: 1.1, stance: 1.3, armL: [-0.4, 1.2, -0.6, 2.0], armR: [1.0, 0.4, 1.4, -0.6] });
  const a = biped({ x: 166, ground: 124, h: 56, build: 1.05, stance: 1.3, armL: [1.1, 0.0, 2.2, -0.1], armR: [-0.2, 0.1, 0.2, 0.0] });
  const [ex, ey] = b.elbows.R, [hx, hy] = b.hands.R, sx = (ex + hx) / 2 + 3, sy = (ey + hy) / 2;
  const [bx, by] = a.hands.L, [px, py] = a.hands.R;
  const bow = `M${r1(bx + 3)} ${r1(by - 20)}Q${r1(bx - 10)} ${r1(by)} ${r1(bx + 3)} ${r1(by + 20)}`;
  return svg(defsW(), [
    rect('url(#sky)'), ridge(R, 112, 3, 4, '#a8a080', 'opacity=".6"'), ground(124, '#8a7a5a'),
    shadow(66, 125, 30), shadow(166, 125, 26),
    g('filter="url(#rim)"', [fig(b), path(helmOf(b) + plume(b), SIL), fig(a), path(helmOf(a), SIL), stroke(bow, 3), stroke(`M${r1(bx + 3)} ${r1(by - 20)}L${r1(px)} ${r1(py)}L${r1(bx + 3)} ${r1(by + 20)}`, 0.6), arrow(bx - 4, by, 180, 12)]),
    `<ellipse cx="${r1(sx)}" cy="${r1(sy)}" rx="8" ry="18" fill="#fff8d0" fill-opacity=".5" stroke="#fff0a0" stroke-width="1.8" filter="url(#glow)"/><ellipse cx="${r1(sx)}" cy="${r1(sy)}" rx="8" ry="18" fill="none" stroke="#ffffff" stroke-width=".9"/>`,
    stroke(`M${r1(ex)} ${r1(ey)}L${r1(sx)} ${r1(sy)}M${r1(hx)} ${r1(hy)}L${r1(sx)} ${r1(sy)}`, 1.4, '#c8b080'),
    arrow(sx + 20, sy - 26, -55, 14), path(sparkle(sx + 8, sy - 3, 7), '#ffffff'), pool('sp', sx + 8, sy - 3, 12, '#ffffff', 0.9),
    sparkles(R, 6, sx, sy - 18, sx + 18, sy + 10, '#ffffff', 2),
  ]);
}

/** W instant 2: a cleric with cupped hands pouring a stream of healing light down onto a fallen knight in helm and mail. */
export function iw2() {
  const R = rng(50002);
  const b = biped({ x: 96, ground: 124, h: 70, build: 0.95, robe: 1, armL: [-0.6, 1.0, -1.4, 1.5], armR: [0.8, 0.9, 1.6, 1.3] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, cx = (lx + rx) / 2 + 1, cy = Math.max(ly, ry) + 1;
  const knight = smooth([[118, 122], [122, 113], [146, 112], [154, 116], [156, 122]]) + taper([[152, 118, 5], [166, 116, 4], [178, 120, 3]]) + taper([[150, 120, 5], [166, 122, 4], [178, 124, 3]]) + taper([[126, 116, 4], [130, 108, 3], [138, 106, 2.4]]);
  const helm = 'M106 112a7 7 0 0 1 14 0v8h-14ZM104 110c-2 -6 -8 -8 -12 -6c4 0 7 3 9 7Z';
  return svg(defsW(), [
    rect('url(#sky)'), pool('l', 136, 112, 44, '#fff0b0', 0.55), ground(124, '#8a7a5a'),
    `<path d="M${r1(cx - 4)} ${r1(cy)}L${r1(cx + 4)} ${r1(cy)}L150 120L118 120Z" fill="url(#holy)" opacity=".85"/>`, `<path d="M${r1(cx - 4)} ${r1(cy)}L${r1(cx + 4)} ${r1(cy)}L150 120L118 120Z" fill="#ffffff" opacity=".35" filter="url(#glow)"/>`,
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL), solid(knight + helm, SIL), path(blade(150, 124, 0, 24, 2.4), SIL), path('M140 124v-8M136 120h8', 'none', `stroke="${SIL}" stroke-width="2.4"`)]),
    stroke('M108 114h10', 0.9, '#fff8d0'),
    stroke(`M${r1(cx - 5)} ${r1(cy - 1)}q5 4 10 0`, 1.2, '#fff8d0'),
    sparkles(R, 16, 112, cy, 156, 122, '#ffffff', 2.2),
  ]);
}

/** W instant 3: a beam of radiance from a rift in a black storm cloud striking a winged demon who recoils, arms over its face. */
export function iw3() {
  const R = rng(50003);
  const d = biped({ x: 132, ground: 126, h: 66, build: 1.3, stance: 1.5, armL: [0.3, -0.2, 1.1, -1.1], armR: [0.7, 0.3, 0.5, -0.9] });
  const u = d.unit, [hx, hy] = d.head;
  const WL = membraneWing(hx - u * 0.8, d.shoulderY + u * 0.4, 40, 26, -1), WR = membraneWing(hx + u * 0.8, d.shoulderY + u * 0.4, 40, 26, 1);
  const tail = taper([[hx + u * 0.4, d.hipY, 3], [hx + u * 2.6, d.ground - u * 0.6, 2], [hx + u * 3.4, d.ground - u * 1.6, 1]]) + `M${r1(hx + u * 3.4)} ${r1(d.ground - u * 1.6 - 4)}l-3 4 6 0Z`;
  return svg(defsW(), [
    rect('url(#sky)'), solid(cloud(54, 14, 54) + cloud(110, 6, 40), '#1e1e30'), pool('gap', 62, 26, 18, '#ffffff', 0.95),
    ground(126, '#8a7a5a'),
    beam(62, 26, hx - 4, hy - 2, 4, 16, 'url(#holy)', 0.85), beam(62, 26, hx - 4, hy - 2, 1.5, 6, '#ffffff', 0.9),
    g(`filter="url(#rim)" transform="rotate(10 ${r1(hx)} ${r1(d.ground)})"`, [path(WL.skin + WR.skin, SIL), fig(d), path(horns(d, 1.2) + tail, SIL)]),
    pool('hit', hx - 4, hy - 2, 20, '#ffffff', 0.85), rays(hx - 4, hy - 2, 8, 24, 12, '#fff8d0', 1, 0.8),
    sparkles(R, 10, 90, 40, 180, 126, '#ffffff', 2.4),
  ]);
}

/** W instant 4: a dome of light over huddled villagers, arrows snapping and glancing off it in sparks. */
export function iw4() {
  const R = rng(50004);
  const huddle = [70, 84, 96, 112, 126].map((x, i) => biped({ x, ground: 124, h: 16 + (i % 2) * 4, armL: [-0.2, -0.6, 0.2, -1.4], armR: [0.2, -0.6, -0.2, -1.4] })).map((b) => b.near).join('');
  const incoming = Array.from({ length: 7 }, (_, i) => arrow(30 + i * 24, 30 + (i % 3) * 8, 60 + (i % 2) * 10, 14)).join('');
  const glance = [[52, 84, -150], [150, 80, -40], [100, 62, -110]].map(([x, y, a]) => arrow(x, y, a, 12) + path(sparkle(x, y, 4), '#ffffff')).join('');
  return svg(defsW(), [
    rect('url(#sky)'), ground(124, '#8a7a5a'),
    path('M40 124V108l10 -8 10 8v16ZM140 124V104l12 -10 12 10v20Z', '#5a4a3a'), `<g fill="${SIL}" filter="url(#rim)">${huddle}</g>`,
    path('M30 124A70 64 0 0 1 170 124Z', '#fff8d0', 'opacity=".15" filter="url(#glow)"'), `<path d="M30 124A70 64 0 0 1 170 124" fill="#fff0a0" fill-opacity=".18" stroke="#fff0a0" stroke-width="1.6"/>`,
    incoming, glance,
    sparkles(R, 10, 34, 64, 166, 120, '#ffffff', 2),
  ]);
}

/** W instant 5: a wide shimmering curtain of light dropping before a cavalry charge, two riders' horses rearing back from it. */
export function iw5() {
  const R = rng(50005);
  let edgeL = '', edgeR = '';
  for (let y = 14; y <= 130; y += 8) { edgeL += `L${r1(46 + Math.sin(y / 6) * 4)} ${y}`; edgeR = `L${r1(104 + Math.sin(y / 6 + 1) * 4)} ${y}` + edgeR; }
  const curtain = `M46 14${edgeL}${edgeR}Z`;
  const rear = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[20, -20], [22, -30], [14, -40], [2, -50], [-8, -56], [-14, -50], [-12, -40], [-2, -32], [8, -22]]) + taper([[-8, -52, 8], [-14, -66, 6], [-18, -72, 5]]) + 'M-16 -78L-22 -76L-32 -66L-30 -62L-24 -63L-16 -68ZM-16 -78l1 -5 2 5ZM-8 -56q2 -10 -6 -22l-4 2q6 8 4 18Z' + taper([[16, -24, 7], [20, -12, 4.5], [14, -6, 3], [16, 0, 2.6]]) + taper([[8, -22, 6], [6, -10, 4], [2, 0, 2.6]]) + taper([[-8, -44, 5], [-20, -40, 3.4], [-22, -30, 2.6]]) + taper([[-4, -40, 5], [-14, -30, 3.4], [-24, -26, 2.4]]) + taper([[22, -28, 3], [30, -22, 2.4], [32, -10, 1.6]]) + taper([[4, -44, 5], [2, -56, 4.4], [0, -60, 3.6]]) + 'M0 -67.6a3.6 3.6 0 1 0 .01 0Z' + taper([[2, -56, 2.4], [-6, -62, 2], [-10, -70, 1.6]]) + taper([[4, -44, 3], [-2, -38, 2.4], [0, -32, 2]]), SIL)}${stroke('M-10 -70L-14 -86', 1.4, SIL)}</g>`;
  return svg([...defsW(), lin('cur', [[0, '#fff8d0', 0.15], [0.5, '#ffffff', 0.85], [1, '#fff8d0', 0.15]], 1, 0)], [
    rect('url(#sky)'), ground(126, '#8a7a5a'),
    troop(R, 0, 40, 126, 12, '#3a2e22'),
    path(curtain, 'url(#cur)', 'filter="url(#glow)"'), path(curtain, 'url(#cur)'), path(Array.from({ length: 7 }, (_, i) => `M${r1(52 + i * 8)} 16Q${r1(48 + i * 8)} 70 ${r1(50 + i * 8)} 128`).join(''), 'none', 'stroke="#ffffff" stroke-width=".8" opacity=".7"'),
    `<g filter="url(#rim)">${rear(138, 126, 0.85)}${rear(174, 126, 0.72)}</g>`,
    sparkles(R, 16, 46, 20, 108, 126, '#ffffff', 2.4),
  ]);
}

/** W instant 6: a colossal sword of light plunging point-down from the clouds, cracking the earth between two armies. */
export function iw6() {
  const R = rng(50006);
  return svg(defsW(), [
    rect('url(#sky)'), path(cloud(100, 10, 50), '#ffffff', 'opacity=".9"'), ground(128, '#8a7a5a'),
    troop(R, 6, 64, 128, 10, '#3a2e22'), troop(R, 136, 196, 128, 10, '#3a2e22'),
    path(blade(100, 32, 90, 96, 16), '#fff8d0', 'opacity=".6" filter="url(#glow)"'), path(blade(100, 32, 90, 96, 16), 'url(#holy)'), path('M100 36V120', 'none', 'stroke="#ffffff" stroke-width="1.2"'),
    stroke('M76 32H124', 6, '#fff0a0'), stroke('M100 8V30', 5, '#f0e0a0'), circ(100, 6, 5, '#fff0a0'),
    stroke('M100 128l-30 10M100 128l-20 14M100 128l26 12M100 128l34 6M100 128l4 16', 1.4, '#3a2e22'), rays(100, 128, 6, 26, 14, '#ffffff', 1.2, 0.7),
    sparkles(R, 14, 60, 20, 140, 128, '#ffffff', 2.4),
  ]);
}

/** W instant 7: a sunburst blinding an enemy army on the plain. */
export function iw7() {
  const R = rng(50007);
  return svg(defsW(), [
    rect('url(#sky)'), pool('s', 100, 50, 120, '#ffffff', 0.95), circ(100, 50, 16, '#ffffff'),
    rays(100, 50, 20, 140, 28, '#fff0b0', 2, 0.6),
    ground(124, '#8a7a5a'), troop(R, 0, 200, 124, 12, '#3a2e22'), path(Array.from({ length: 12 }, (_, i) => `M${8 + i * 16} 112l-3 -4`).join(''), 'none', 'stroke="#3a2e22" stroke-width="1.4"'),
    sparkles(R, 20, 0, 0, 200, 110, '#ffffff', 2.4),
  ]);
}

/** W instant 8+: the heavens open, pillars of light falling on a vast battlefield. */
export function iw8() {
  const R = rng(50008);
  return svg(defsW(), [
    rect('url(#sky)'), path(cloud(30, 14, 40) + cloud(100, 6, 54) + cloud(170, 14, 40), '#ffffff', 'opacity=".9"'), pool('o', 100, 20, 60, '#ffffff', 0.9),
    ...[20, 60, 100, 140, 180].map((x, i) => beam(100 + (x - 100) * 0.3, 20, x, 132, 3, 12, 'url(#holy)', 0.75 - Math.abs(i - 2) * 0.08)).join(''),
    ground(132, '#8a7a5a'), troop(R, 0, 200, 132, 7, '#3a2e22'),
    ...[[40, 30], [160, 34]].map(([x, y]) => `<g fill="${SIL}">${path(spreadWing(x, y, 12, 8, -1, 5) + spreadWing(x, y, 12, 8, 1, 5), '#fff8e0')}</g>`).join(''),
    sparkles(R, 24, 0, 0, 200, 130, '#ffffff', 2.4),
  ]);
}

/* ------------------------------------------------------------------ blue */

/** U instant 0: a single rune glowing flat on dark still water, mirrored and ringed by ripples. */
export function iu0() {
  const R = rng(51000);
  return svg(defsU(), [
    rect('url(#sky)'), ground(96, '#0a2440'),
    `<g transform="translate(100 112) scale(1 .32) translate(-100 -112)">${glyph(100, 112, 26, '#8ad8ff')}</g>`, pool('r', 100, 112, 30, '#8ad8ff', 0.5),
    ...[34, 46, 58].map((r, i) => `<ellipse cx="100" cy="112" rx="${r}" ry="${r * 0.32}" fill="none" stroke="#8ad8ff" stroke-width=".6" opacity="${0.6 - i * 0.18}"/>`).join(''),
    path('M100 120v14', 'none', 'stroke="#8ad8ff" stroke-width="3" opacity=".3" filter="url(#glow)"'),
    specks(R, 30, 0, 0, 200, 96, '#c8e8ff', 0.3, 1, 0.7),
  ]);
}

/** U instant 1: a hooded wizard snapping his fingers, an enemy caster's fiery orb shattering into sharp shards between them. */
export function iu1() {
  const R = rng(51001);
  const b = biped({ x: 50, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.9, -0.2, 1.8, -0.6] });
  const e = biped({ x: 166, ground: 126, h: 60, build: 1.0, robe: 1, armL: [-0.9, 0.0, -1.8, -0.3], armR: [0.3, 1.1, 0.5, 2.0] });
  const [rx, ry] = b.hands.R, [ex, ey] = e.hands.L, ox = 110, oy = 72;
  const snap = taper([[rx, ry, 2.2], [rx + 4, ry - 3, 1.4]]) + taper([[rx, ry, 2], [rx + 5, ry + 1, 1.2]]);
  const shards = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, d = 10 + (i % 3) * 7, x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d; return `<path d="M-1.4 -5L1.4 -1L0.6 4L-1.6 1Z" fill="${i % 2 ? '#ffb070' : '#e8f8ff'}" stroke="${SIL}" stroke-width=".3" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a * 57 + 90)})"/>`; }).join('');
  return svg([...defsU(), lin('fireU', [[0, '#fff0b0'], [1, '#ff6a2a']])], [
    rect('url(#sky)'), ground(126, '#0e2a44'),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL), path(snap, SIL), fig(e), path(hoodOf(e), SIL)]),
    beam(ex, ey, ox + 10, oy, 0.5, 6, 'url(#fireU)', 0.6), pool('o', ox, oy, 16, '#ffb070', 0.7),
    path(`M${ox - 8} ${oy - 2}l6 2 -4 5 7 1M${ox + 2} ${oy - 8}l1 7 6 -2`, 'none', 'stroke="#ffffff" stroke-width="1.2"'),
    shards,
    pool('h', rx + 4, ry - 2, 10, '#c8f0ff', 0.95), stroke(`M${r1(rx + 6)} ${r1(ry - 6)}l3 -4M${r1(rx + 8)} ${r1(ry - 2)}l4 -1M${r1(rx + 4)} ${r1(ry - 7)}l0 -4`, 0.8, '#c8f0ff'),
    ...[0, 1, 2].map((k) => `<path d="M${r1(rx + 10 + k * 8)} ${r1(ry - 8 - k * 3)}q4 6 0 12" fill="none" stroke="#8ad8ff" stroke-width=".8" opacity="${r1(0.9 - k * 0.25)}"/>`).join(''),
    specks(R, 20, 0, 0, 200, 120, '#c8e8ff', 0.3, 1, 0.7),
  ]);
}

/** U instant 2: a ward of swirling water catching a fireball before a mage. */
export function iu2() {
  const R = rng(51002);
  const b = biped({ x: 70, ground: 126, h: 66, build: 0.95, robe: 1, armL: [0.8, 0.0, 1.6, -0.4], armR: [0.9, 0.0, 1.8, -0.4] });
  return svg([...defsU(), lin('fire', [[0, '#fff6c4'], [0.4, '#ffc04a'], [1, '#e0401a']])], [
    rect('url(#sky)'), ground(126, '#0e2a44'),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL)]),
    `<circle cx="116" cy="84" r="20" fill="#8ad8ff" fill-opacity=".25" stroke="#8ad8ff" stroke-width="1.4"/>`, vortex(116, 84, 22, '#c8f0ff', 6, 1.4),
    `<circle cx="120" cy="84" r="7" fill="url(#fire)"/>`, path('M127 84l30 -6 -26 10Z', '#ff8a3a', 'opacity=".6"'),
    specks(R, 20, 0, 0, 200, 120, '#c8e8ff', 0.3, 1, 0.7),
  ]);
}

/** U instant 3: a towering wave curling its crest over a curved-hull galley, oars dipping as it is swamped. */
export function iu3() {
  const R = rng(51003);
  const hull = 'M-36 0Q-30 12 0 12Q28 12 36 -2L42 -14Q44 -20 40 -20Q38 -14 34 -6Z';
  const oars = Array.from({ length: 7 }, (_, i) => `M${-26 + i * 8} 6l-6 14`).join('');
  const galley = `<g transform="translate(96 92) rotate(-10)"><path d="${hull}" fill="${SIL}"/><path d="M-2 0V-34" stroke="${SIL}" stroke-width="2"/><path d="M-16 -30Q-2 -24 12 -30V-10Q-2 -6 -16 -10Z" fill="${SIL}"/><path d="${oars}" stroke="${SIL}" stroke-width="1.2"/></g>`;
  const crest = 'M20 112Q40 60 100 30Q150 10 178 30Q188 40 176 50Q170 40 158 42Q168 48 158 58Q148 48 132 52Q110 60 96 112Z';
  return svg(defsU(), [
    rect('url(#sky)'), ground(112, '#0e3a5a'),
    path(crest, '#2a6a9a'), path('M60 112Q70 74 110 48Q140 34 160 40', 'none', 'stroke="#4a8ab8" stroke-width="6" opacity=".7"'),
    path('M100 30Q150 10 178 30Q188 40 176 50Q170 40 158 42Q168 48 158 58Q148 48 132 52', 'none', 'stroke="#e8f8ff" stroke-width="1.6"'),
    `<g filter="url(#rim)">${galley}</g>`,
    path('M60 112Q90 100 140 112Z', '#4a8ab8'), path('M64 110q10 -6 20 -2M104 106q12 -4 24 2', 'none', 'stroke="#e8f8ff" stroke-width="1"'),
    sparkles(R, 14, 120, 40, 190, 70, '#e8f8ff', 1.8),
    specks(R, 40, 100, 50, 190, 112, '#e8f8ff', 0.4, 1.2, 0.8),
  ]);
}

/** U instant 4: a spiraling whirlpool dragging a tilted sailing ship down into its dark throat. */
export function iu4() {
  const R = rng(51004);
  let spiral = 'M100 114';
  for (let i = 1; i <= 80; i++) { const t = i / 80, a = t * Math.PI * 8, r = 4 + t * 88; spiral += `L${r1(100 + Math.cos(a) * r)} ${r1(114 + Math.sin(a) * r * 0.3)}`; }
  const ship = `<g transform="translate(140 104) rotate(34)"><path d="M-14 0L14 0L10 7L-10 7Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22L14 -12L1 -6Z" fill="${SIL}"/></g>`;
  return svg([...defsU(), `<radialGradient id="th" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0e3a5a" stop-opacity="0"/></radialGradient>`], [
    rect('url(#sky)'), ground(84, '#0e3a5a'),
    `<ellipse cx="100" cy="114" rx="40" ry="12" fill="url(#th)"/>`,
    stroke(spiral, 2, '#8ad8ff', 'opacity=".8"'), stroke(spiral, 0.6, '#e8f8ff'),
    `<g filter="url(#rim)">${ship}</g>`, path('M148 100q6 -6 10 0', 'none', 'stroke="#e8f8ff" stroke-width="1"'),
    specks(R, 30, 0, 84, 200, 140, '#e8f8ff', 0.4, 1.2, 0.8),
  ]);
}

/** U instant 5: a mage at the eye of a storm of open books and loose curling pages. */
export function iu5() {
  const R = rng(51005);
  const b = biped({ x: 100, ground: 128, h: 70, build: 0.95, robe: 1, armL: [0.7, 0.3, 1.2, 0.4], armR: [0.7, 0.3, 1.2, 0.4] });
  const book = (x, y, s, a) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${r1(s)})"><path d="M0 0L-9 -4L-9 4L0 7ZM0 0L9 -4L9 4L0 7Z" fill="#e8f0ff" stroke="${SIL}" stroke-width=".7"/><path d="M-2 1L-7 -1M-2 3L-7 1M2 1L7 -1M2 3L7 1" stroke="#5a7ab0" stroke-width=".5"/></g>`;
  const items = Array.from({ length: 14 }, (_, i) => { const t = i / 14, a = t * Math.PI * 2 + between(R, -0.2, 0.2), rr = 40 + (i % 3) * 12, x = 100 + Math.cos(a) * rr, y = 74 + Math.sin(a) * rr * 0.6; return i % 3 === 2 ? `<path d="M${r1(x)} ${r1(y)}q4 -3 8 0q-2 4 -8 4Z" fill="#e8f0ff" opacity=".9" transform="rotate(${r1(a * 57)} ${r1(x)} ${r1(y)})"/>` : book(x, y, between(R, 0.7, 1.3), a * 57 + 90); }).join('');
  return svg(defsU(), [
    rect('url(#sky)'), ground(128, '#0e2a44'),
    vortex(100, 74, 64, '#8ad8ff', 7, 1.2), items,
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL)]), pool('bk', 100, b.hands.L[1], 14, '#c8f0ff', 0.9),
    specks(R, 20, 0, 0, 200, 120, '#c8e8ff', 0.3, 1, 0.7),
  ]);
}

/** U instant 6: time stops: arrows and a falling axe frozen in midair before a mage. */
export function iu6() {
  const R = rng(51006);
  const b = biped({ x: 60, ground: 126, h: 66, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.9, -0.2, 1.8, -0.6] });
  const w = biped({ x: 150, ground: 126, h: 70, build: 1.2, stance: 1.2, armL: [-0.6, -0.8, -0.6, -2.2], armR: [0.6, -0.8, -0.2, -2.2] });
  let arrows = '';
  for (let i = 0; i < 6; i++) { const y = 60 + i * 8, x = 100 + (i % 2) * 10; arrows += `M${x} ${y}h-16M${x - 16} ${y}l3 -2v4Z`; }
  return svg(defsU(), [
    rect('url(#sky)'), ground(126, '#0e2a44'),
    g('filter="url(#rim)"', [fig(b), path(hoodOf(b), SIL), fig(w), path(helmOf(w), SIL), stroke(`M${r1(w.hands.R[0])} ${r1(w.hands.R[1])}V${r1(w.hands.R[1] - 20)}`, 2), path(`M${r1(w.hands.R[0])} ${r1(w.hands.R[1] - 20)}q8 2 6 10q-4 -2 -6 -2Z`, SIL)]),
    stroke(arrows, 1.1, SIL), `<rect x="0" y="0" width="200" height="140" fill="#8ad8ff" opacity=".08"/>`,
    glyph(b.hands.R[0] + 10, b.hands.R[1], 10, '#8ad8ff'), ...[0, 1, 2].map((k) => `<circle cx="100" cy="80" r="${30 + k * 16}" fill="none" stroke="#8ad8ff" stroke-width=".6" opacity="${0.6 - k * 0.15}"/>`).join(''),
    specks(R, 20, 0, 0, 200, 120, '#c8e8ff', 0.3, 1, 0.7),
  ]);
}

/** U instant 7: a tidal wave rising over a fleet of warships. */
export function iu7() {
  const R = rng(51007);
  let ships = '';
  for (let i = 0; i < 4; i++) { const x = 20 + i * 44; ships += `M${x} 118l20 0l-4 6h-12ZM${x + 10} 118V100l10 8Z`; }
  return svg(defsU(), [
    rect('url(#sky)'), ground(118, '#0e3a5a'),
    wave(-10, 200, 118, 104, '#1a4a7a'), wave(10, 190, 118, 84, '#2a6a9a'),
    path('M-10 30q30 -10 60 0q30 10 60 0q30 -10 60 0q20 6 40 0', 'none', 'stroke="#e8f8ff" stroke-width="2"'),
    path(ships, SIL),
    specks(R, 40, 0, 10, 200, 118, '#e8f8ff', 0.4, 1.2, 0.8),
  ]);
}

/** U instant 8+: a maelstrom spiraling from the sea into the sky, swallowing the horizon. */
export function iu8() {
  const R = rng(51008);
  return svg(defsU(), [
    rect('url(#sky)'), ground(112, '#0e3a5a'),
    ...Array.from({ length: 9 }, (_, i) => { const y = 112 - i * 12, rx = 20 + i * 9; return `<ellipse cx="${100 + Math.sin(i) * 6}" cy="${y}" rx="${rx}" ry="${rx * 0.25}" fill="none" stroke="${i % 2 ? '#8ad8ff' : '#4a8ab8'}" stroke-width="${2.6 - i * 0.15}" opacity=".85"/>`; }).join(''),
    zap(bolt(130, 10, 110, 60, 51081, 6, 6), 1.2), zap(bolt(60, 8, 80, 50, 51082, 6, 6), 1),
    path('M20 116l14 0l-3 4h-9ZM26 116V104l6 6Z', SIL), path('M170 118l10 0l-2 3h-6Z', SIL),
    specks(R, 40, 0, 0, 200, 140, '#e8f8ff', 0.4, 1.2, 0.8),
  ]);
}

/* ------------------------------------------------------------------ black */

/** B instant 0: a single drop of blood falling into a black chalice. */
export function ib0() {
  const R = rng(52000);
  return svg(defsB(), [
    rect('url(#sky)'), ground(120, '#140a14'),
    path('M84 80h32q-2 18 -16 22q-14 -4 -16 -22ZM98 102h4v12h-4ZM90 114h20v6H90Z', SIL, 'filter="url(#rim)"'),
    path('M100 56c-4 6 -4 10 0 12c4 -2 4 -6 0 -12Z', '#c81a2a'), pool('d', 100, 64, 12, '#ff3a3a', 0.6),
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.2, 0.8, 0.6),
  ]);
}

/** B instant 1: an assassin stepping out of a dark archway, short dagger poised a hand's width from the back of a sentry looking away. */
export function ib1() {
  const R = rng(52001);
  const b = biped({ x: 46, ground: 126, h: 58, build: 0.9, stance: 1.6, armL: [0.8, 0.6, 1.4, 1.0], armR: [1.0, 0.4, 2.0, 0.2] });
  const guard = biped({ x: 104, ground: 126, h: 66, build: 1.1, stance: 1.0, armL: [-0.3, 1.2, -0.4, 2.2], armR: [1.0, 0.0, 2.0, -0.4] });
  const [rx, ry] = b.hands.R, u = guard.unit, [gx, gy] = guard.head;
  const visor = `M${r1(gx + u * 0.6)} ${r1(gy - u * 0.2)}l${r1(u * 0.5)} ${r1(u * 0.3)}l${r1(-u * 0.5)} ${r1(u * 0.2)}Z`;
  const plumeBack = `M${r1(gx - u * 0.2)} ${r1(gy - u * 0.9)}c-4 -2 -10 0 -12 6c3 -3 7 -4 11 -3Z`;
  const [lx, ly] = guard.hands.R;
  return svg(defsB(), [
    rect('url(#sky)'), moon(176, 22, 9, '#e8d0f0', 2), ground(126, '#140a14'),
    path('M0 126V20H64V126ZM16 126V64a18 18 0 0 1 36 0V126Z', '#2a1a2e', 'fill-rule="evenodd"'), path('M16 126V64a18 18 0 0 1 36 0V126Z', '#06030a'), path('M14 64a20 20 0 0 1 40 0', 'none', 'stroke="#4a3a50" stroke-width="2.4"'),
    path('M0 40h16M0 80h16M52 40h12M52 90h12', 'none', 'stroke="#1a0e1e" stroke-width="1"'),
    g('filter="url(#rim)"', [fig(guard), path(helmOf(guard) + visor + plumeBack, SIL), stroke(`M${r1(guard.hands.L[0])} 128V${r1(gy - 14)}`, 1.6), fig(b), path(hoodOf(b, 1.5), SIL), path(blade(rx, ry, -10, 8, 2.2), SIL)]),
    path(`M${r1(lx + 2)} ${r1(ly - 2)}h6v8h-6Z`, '#ffd08a'), pool('lamp', lx + 5, ly + 2, 18, '#ffd08a', 0.6),
    stroke(`M${r1(rx + 3)} ${r1(ry - 1)}h5`, 0.6, '#e8d0ff'),
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.2, 0.8, 0.6),
  ]);
}

/** B instant 2: a skeletal hand, wrist to fingertips, bursting up through a cracked grave slab, chunks of stone flying. */
export function ib2() {
  const R = rng(52002);
  const fingers = [[-10, -22, -14], [-4, -28, -4], [2, -30, 4], [8, -26, 10]];
  let bones = 'M97 128L96 104M103 128L104 104';
  let knuckles = '';
  fingers.forEach(([dx, dy, tip]) => { const x0 = 100 + dx * 0.5, y0 = 96, x1 = 100 + dx, y1 = 96 + dy * 0.4, x2 = 100 + dx + (tip - dx) * 0.5, y2 = 96 + dy * 0.72, x3 = 100 + tip, y3 = 96 + dy; bones += `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}L${r1(x3)} ${r1(y3)}`; knuckles += `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="1.5"/><circle cx="${r1(x2)}" cy="${r1(y2)}" r="1.2"/>`; });
  bones += 'M93 102L86 94L84 88';
  const palm = 'M93 104L107 104L106 96L94 96Z';
  const chunks = Array.from({ length: 8 }, (_, i) => { const x = between(R, 66, 134), y = between(R, 60, 100), s = between(R, 2.4, 4.4); return path(`M${r1(x)} ${r1(y)}l${r1(s)} ${r1(-s * 0.6)}l${r1(s * 0.6)} ${r1(s)}l${r1(-s)} ${r1(s * 0.6)}Z`, '#5a4a50', `transform="rotate(${i * 40} ${r1(x)} ${r1(y)})" stroke="${SIL}" stroke-width=".4"`); }).join('');
  return svg(defsB(), [
    rect('url(#sky)'), moon(40, 30, 12, '#e8d0f0', 3), ground(126, '#140a14'),
    path('M150 126V96a10 10 0 0 1 20 0V126ZM30 126V100h4V126ZM24 106h16', '#1e0e20', 'stroke="#1e0e20" stroke-width="2"'),
    pool('h', 100, 104, 30, '#a86aff', 0.5),
    `<g transform="rotate(-14 96 126)">${path('M56 126L62 114H96L98 126Z', '#4a3a44', `stroke="${SIL}" stroke-width=".8"`)}</g>`, `<g transform="rotate(12 104 126)">${path('M102 126L104 114H138L144 126Z', '#4a3a44', `stroke="${SIL}" stroke-width=".8"`)}</g>`,
    path('M70 120l6 -3 4 2M120 118l6 2 4 -3', 'none', `stroke="${SIL}" stroke-width=".6"`),
    path(palm, '#e8d8c8'), stroke(bones, 2.6, '#e8d8c8'), `<g fill="#e8d8c8">${knuckles}</g>`, stroke('M96 104L97 97M100 104V96M104 104L103 97' + bones, 0.5, '#8a7a6a', 'opacity=".6"'),
    chunks,
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.2, 0.8, 0.6),
  ]);
}

/** B instant 3: a knight sunk to the waist in a black pool, thin shadow tendrils coiling his chest and arm, one hand clawing at the air. */
export function ib3() {
  const R = rng(52003);
  const wy = 104;
  const k = biped({ x: 100, ground: 150, h: 92, build: 1.15, stance: 0.6, armL: [-0.9, 0.2, -1.6, 0.8], armR: [0.5, -1.0, 0.8, -2.5] });
  const u = k.unit, [hx, hy] = k.hands.R, half = u * 1.25;
  const tl = (pts, w) => solid(taper(pts.map(([x, y], i) => [x, y, w * (1 - (i / pts.length) * 0.75)])), '#2a0e34');
  const sy = k.shoulderY, ex = k.elbows.R[0], ey = k.elbows.R[1];
  const tend = tl([[58, wy + 2], [66, sy + u * 2.6], [86, sy + u * 3.0], [114, sy + u * 2.2], [122, sy + u * 1.6]], 4)
    + tl([[142, wy + 2], [134, sy + u * 1.6], [112, sy + u * 1.6], [88, sy + u * 0.8], [82, sy + u * 0.2]], 3.6)
    + tl([[132, wy + 2], [ex + 10, ey + 10], [ex - 3, ey + 3], [ex + 3, ey - 3], [ex + 7, ey]], 3);
  const plumeOn = `M${r1(k.head[0])} ${r1(k.head[1] - u * 0.6)}c-2 -6 -10 -8 -16 -2c5 -1 10 0 14 4Z`;
  return svg([...defsB(), `<clipPath id="pl"><rect x="-10" y="-10" width="220" height="${wy + 10}"/></clipPath>`], [
    rect('url(#sky)'), ground(112, '#140a14'),
    `<ellipse cx="100" cy="${wy + 4}" rx="60" ry="9" fill="#06020a"/>`, pool('p', 100, wy + 4, 56, '#6a1a8a', 0.5),
    g('filter="url(#rim)"', [`<g clip-path="url(#pl)">${fig(k)}${path(helmOf(k) + plumeOn, SIL)}</g>`]),
    stroke(claw(hx, hy, -90, 6), 1.3), pool('c', hx, hy - 3, 8, '#d8b0ff', 0.4),
    `<g filter="url(#rim)">${tend}</g>`,
    `<ellipse cx="100" cy="${wy + 4}" rx="36" ry="4" fill="none" stroke="#c88aff" stroke-width=".8" opacity=".7"/>`,
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.2, 0.8, 0.6),
  ]);
}

/** B instant 4: a plague cloud of grinning skulls rolling down between the houses of a village. */
export function ib4() {
  const R = rng(52004);
  let houses = '';
  for (let i = 0; i < 8; i++) { const x = 6 + i * 25, h = between(R, 12, 18); houses += `M${r1(x)} 128V${r1(128 - h)}l8 -8 8 8V128Z`; }
  const drips = [22, 47, 72, 97, 122, 147, 172].map((x) => `M${x - 6} 96Q${x} 128 ${x + 6} 96Z`).join('');
  return svg(defsB(), [
    rect('url(#sky)'), ground(128, '#140a14'), path(houses, '#1e0e20'),
    path(cloud(50, 70, 50) + cloud(130, 64, 56) + cloud(90, 90, 40) + drips, '#4a6a3a', 'opacity=".7" filter="url(#glow)"'),
    path(drips, '#4a6a3a', 'opacity=".45"'),
    ...[[56, 64, 1.4], [124, 58, 1.6], [92, 86, 1.2], [160, 80, 1]].map(([x, y, s]) => skull(x, y, s, '#2a3a20', '#c8ff8a')).join(''),
    specks(R, 30, 0, 40, 200, 128, '#c8ff8a', 0.3, 0.9, 0.6),
  ]);
}

/** B instant 5: a hooded reaper's great scythe sweeping low through a line of soldiers, some toppling. */
export function ib5() {
  const R = rng(52005);
  const reaper = biped({ x: 46, ground: 128, h: 88, build: 1.1, robe: 1, armL: [0.8, 0.0, 1.8, 0.4], armR: [0.8, 0.6, 1.6, 1.2] });
  const [rx, ry] = reaper.hands.R, [lx, ly] = reaper.hands.L;
  const toppled = [[120, 124, 70], [150, 126, -64]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${path(`M${x} ${y}v-8h4v8ZM${x + 2} ${y - 10}a2 2 0 1 0 .01 0Z`, '#2a1a2a')}</g>`).join('');
  return svg(defsB(), [
    rect('url(#sky)'), moon(160, 24, 12, '#e8d0f0', 3), ground(128, '#140a14'),
    troop(R, 70, 110, 128, 14, '#2a1a2a'), troop(R, 160, 196, 128, 14, '#2a1a2a'), toppled,
    g('filter="url(#rim)"', [fig(reaper), path(hoodOf(reaper, 1.6), SIL), stroke(`M${r1(lx - 4)} ${r1(ly - 10)}L${r1(rx + 10)} ${r1(ry + 6)}`, 2.6)]),
    path(`M${r1(rx + 8)} ${r1(ry + 6)}Q120 96 190 116Q124 104 ${r1(rx + 12)} ${r1(ry + 14)}Z`, '#d8c8e8'), path(`M${r1(rx + 8)} ${r1(ry + 6)}Q120 96 190 116`, 'none', 'stroke="#ffffff" stroke-width="1"'),
    path(`M${r1(rx + 8)} ${r1(ry + 6)}Q120 96 190 116Q124 104 ${r1(rx + 12)} ${r1(ry + 14)}Z`, '#a86aff', 'opacity=".3" filter="url(#glow)"'),
    path('M70 106q60 -14 120 6', 'none', 'stroke="#d8b0ff" stroke-width=".8" stroke-dasharray="3 4" opacity=".6"'),
    eye(reaper.head[0] + 3, reaper.head[1] + 2, 1, '#c88aff'),
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.2, 0.8, 0.6),
  ]);
}

/** B instant 6: a giant taloned hand from the dark sky gripping a ghostly soul and tearing it upward out of a warrior arched in agony. */
export function ib6() {
  const R = rng(52006);
  const w = biped({ x: 100, ground: 132, h: 66, build: 1.2, stance: 1.2, armL: [-1.0, 0.6, -1.8, 1.4], armR: [1.0, 0.6, 1.8, 1.4] });
  const u = w.unit;
  const soul = biped({ x: 100, ground: w.shoulderY + u * 1.4, h: 56, build: 1.0, armL: [-0.8, -0.6, -1.0, -1.8], armR: [0.8, -0.6, 1.0, -1.8] });
  const sy = soul.shoulderY;
  const palm = 'M84 -6L116 -6L120 10L80 10Z';
  const talons = [[84, -1], [96, -1], [108, -1], [118, 2]].map(([x, y], i) => path(taper([[x, 8, 6], [x + (i - 1.5) * 4, sy - 6, 4], [x + (i - 1.5) * 2, sy + 4, 2]]), SIL) + path(`M${r1(x + (i - 1.5) * 2 - 2)} ${r1(sy + 4)}l2 6 2 -5Z`, SIL)).join('');
  return svg(defsB(), [
    rect('url(#sky)'), ground(132, '#140a14'),
    `<g transform="rotate(-8 100 132)" filter="url(#rim)">${fig(w)}${path(helmOf(w), SIL)}</g>`,
    `<clipPath id="sc"><rect x="-10" y="-10" width="220" height="${r1(w.shoulderY + u * 1.6)}"/></clipPath>`,
    `<g clip-path="url(#sc)"><g fill="#e8d8ff" opacity=".75" filter="url(#glow)">${soul.far}${soul.near}</g><g fill="#c8b0ff" opacity=".55">${soul.far}${soul.near}</g></g>`,
    stroke(`M92 ${r1(w.shoulderY + u * 1.2)}q-4 -10 2 -20M108 ${r1(w.shoulderY + u * 1.2)}q4 -10 -2 -20`, 1, '#e8d8ff', 'opacity=".7"'),
    g('filter="url(#rim)"', [path(palm, SIL), talons, path('M80 -10L120 -10L116 -2L84 -2Z', SIL)]),
    specks(R, 20, 0, 0, 200, 120, '#d8b0ff', 0.2, 0.8, 0.6),
  ]);
}

/** B instant 7: a black sun eclipse withering an army to dust. */
export function ib7() {
  const R = rng(52007);
  return svg(defsB(), [
    rect('url(#sky)'), pool('e', 100, 44, 60, '#a86aff', 0.6), circ(100, 44, 22, '#000000'), `<circle cx="100" cy="44" r="23" fill="none" stroke="#e8d0ff" stroke-width="1.4"/>`,
    rays(100, 44, 26, 70, 24, '#a86aff', 1.2, 0.5),
    ground(126, '#140a14'), troop(R, 0, 200, 126, 12, '#2a1a2a'),
    path(Array.from({ length: 30 }, () => `M${r1(between(R, 0, 200))} ${r1(between(R, 100, 126))}l${r1(between(R, -2, 2))} -3`).join(''), 'none', 'stroke="#8a7a8a" stroke-width=".8" opacity=".7"'),
    specks(R, 30, 0, 60, 200, 126, '#8a7a8a', 0.3, 0.9, 0.6),
  ]);
}
