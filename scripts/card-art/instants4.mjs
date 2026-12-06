// Instants, part 4: two-color white-black, blue-red and black-green, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, specks, smooth, rimFilter, rng, between, r1, eye, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, hoodOf, helmOf, bolt, zap, beam, glyph, vortex, tendrils, wave, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsWB = () => base([[0, '#0e0a1a'], [0.55, '#4a3a5a'], [1, '#d8c8a0']], '#fff4e0');
const defsUR = () => base([[0, '#0a1430'], [0.55, '#4a3a6a'], [1, '#e8804a']], '#d8f0ff');
const defsBG = () => base([[0, '#060a06'], [0.55, '#1e2a1a'], [1, '#5a6a3a']], '#d8f0b0');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const boat = (x, y, s, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>`;
const ghost = (x, y, s, col) => path(`M${r1(x - 6 * s)} ${r1(y + 14 * s)}V${r1(y)}a${r1(6 * s)} ${r1(7 * s)} 0 0 1 ${r1(12 * s)} 0V${r1(y + 14 * s)}l${r1(-3 * s)} ${r1(-3 * s)}l${r1(-3 * s)} ${r1(3 * s)}l${r1(-3 * s)} ${r1(-3 * s)}Z`, col, 'opacity=".75"');
const spider = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid('M0 -6a8 9 0 1 0 .01 0ZM0 6a5 5 0 1 0 .01 0Z' + [-1, 1].flatMap((d) => [[-6, -10], [-2, -12], [2, -12], [6, -8]].map(([a, b], i) => taper([[d * 4, i * 3 - 2, 1.6], [d * (14 + i), b + i * 4, 1.2], [d * (18 + i * 2), b + 14 + i * 4, 0.8]]))).join(''), SIL)}</g>`;

const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelClip = (id, b) => `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath>`;
const crow = (x, y, a, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${solid(spreadWing(0, 0, 14, 7, -1, 4) + spreadWing(2, 0, 14, 7, 1, 4) + 'M-3 2Q2 -3 8 0L12 1L8 3Q2 6 -3 2ZM-3 2l-6 3 2 -4Z', SIL)}</g>`;
const jag = (pts, seed, amp) => { const R = rng(seed); return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x + (i ? between(R, -amp, amp) : 0))} ${r1(y + (i ? between(R, -amp, amp) : 0))}`).join(''); };

/* ------------------------------------------------------------------ white-black */

/** WB instant 1: a helmed knight kneeling on one knee before a pale gravestone, both hands on the crossguard of his upright sword as spirit-light flows into it. */
export function iwb1() {
  const R = rng(60001);
  const k = biped({ x: 54, ground: 136, h: 68, build: 1.1, stance: 0.4, armL: [-1.0, 0.8, -1.9, 1.2], armR: [0.7, 0.9, 1.7, 1.2] });
  const sx = k.hands.R[0] + 1, sy = k.hands.R[1];
  const sword = `<path d="${blade(sx, sy + 2, 90, 124 - sy, 3.4)}" fill="#d8d8e0" stroke="${SIL}" stroke-width=".8"/><path d="M${r1(sx - 7)} ${r1(sy)}h14v3h-14Z" fill="#c8a060" stroke="${SIL}" stroke-width=".6"/><path d="M${r1(sx - 1.4)} ${r1(sy - 9)}h2.8v9h-2.8Z" fill="#3a2414"/><circle cx="${r1(sx)}" cy="${r1(sy - 10)}" r="2" fill="#c8a060"/>`;
  const wisp = `M122 90C114 78 104 80 100 70C96 60 ${r1(sx + 10)} ${r1(sy - 20)} ${r1(sx)} ${r1(sy - 10)}`;
  return svg([...defsWB(), kneelClip('kn', k)], [
    rect('url(#sky)'), moon(170, 26, 10, '#fff4e0', 2), ground(126, '#1a1420'),
    path('M110 126V90a12 12 0 0 1 24 0V126Z', '#9a90a8', 'stroke="#fff4e0" stroke-width="1.2" filter="url(#rim)"'), stroke('M116 98h12M122 94v10', 1.2, '#4a4050'),
    g('filter="url(#rim)"', [`<g clip-path="url(#kn)">${fig(k)}</g>`, path(helmOf(k) + kneelLegs(k, 1, 126), SIL)]),
    stroke(`M${r1(k.head[0] - k.unit * 0.4)} ${r1(k.head[1])}h${r1(k.unit * 0.8)}`, 0.8, '#fff4e0'),
    sword,
    stroke(wisp, 6, '#fff4e0', 'opacity=".35" filter="url(#glow)"'), stroke(wisp, 1.6, '#ffffff', 'opacity=".9"'), pool('t', sx, sy - 6, 12, '#ffffff', 0.85),
    sparkles(R, 12, 86, 50, 140, 110, '#ffffff', 2),
  ]);
}

/** WB instant 2: a hooded inquisitor bringing a glowing blade down two-handed on a horned demon kneeling before him. */
export function iwb2() {
  const R = rng(60002);
  const q = biped({ x: 70, ground: 126, h: 72, build: 1.0, robe: 1, armL: [-0.4, -1.0, -0.8, -2.2], armR: [0.4, -1.0, 0.8, -2.2] });
  const d = biped({ x: 132, ground: 126, h: 64, build: 1.3, stance: 0.4, armL: [-0.6, 0.6, -0.4, 1.6], armR: [0.6, 0.6, 1.0, 1.4] });
  const hx = (q.hands.L[0] + q.hands.R[0]) / 2, hy = (q.hands.L[1] + q.hands.R[1]) / 2;
  return svg([...defsWB(), kneelClip('kn', d)], [
    rect('url(#sky)'), ground(126, '#1a1420'),
    g('filter="url(#rim)"', [fig(q), path(hoodOf(q, 1.6), SIL), stroke(`M${r1(hx)} ${r1(hy + 4)}v-10`, 2.6), stroke(`M${r1(hx - 6)} ${r1(hy - 6)}h12`, 2), `<g clip-path="url(#kn)">${fig(d)}</g>`, path(horns(d, 1.2) + kneelLegs(d, 1), SIL)]),
    `<path d="${blade(hx, hy - 6, -50, 50, 4.4)}" fill="#fff8e0" filter="url(#glow)"/><path d="${blade(hx, hy - 6, -50, 50, 2.6)}" fill="#ffffff"/>`,
    eye(d.head[0] - 2, d.head[1], 1, '#ff4a3a'), eye(d.head[0] + 2, d.head[1], 1, '#ff4a3a', -1),
    stroke(`M${r1(hx + 20)} ${r1(hy - 40)}q14 10 12 30`, 1, '#fff8e0', 'opacity=".6"'),
    sparkles(R, 10, 60, 10, 160, 80, '#ffffff', 2),
  ]);
}

/** WB instant 3: a dark-winged angel reaching down to a fallen soldier, his soul rising as light into her hand. */
export function iwb3() {
  const R = rng(60003);
  const a = biped({ x: 110, ground: 96, h: 62, build: 0.95, robe: 1, armL: [-0.4, 1.0, -0.8, 1.9], armR: [0.6, 1.2, 0.8, 2.4] });
  const [hx, hy] = a.hands.R;
  const wl = spreadWing(a.head[0] - 6, a.shoulderY + 4, 56, 30, -1), wr = spreadWing(a.head[0] + 6, a.shoulderY + 4, 56, 30, 1);
  return svg(defsWB(), [
    rect('url(#sky)'), ground(126, '#1a1420'),
    g('filter="url(#rim)"', [solid(wl + wr, '#1a1020'), fig(a), path(hoodOf(a), SIL)]),
    path('M100 126c4 -6 20 -8 34 -6c8 2 12 4 14 6Z', SIL), circ(98, 121, 4.4, SIL), stroke('M140 124l14 -8', 1.6),
    ghost(118, 104, 1, '#fff4e0'), beam(118, 106, hx, hy, 2, 3, '#fff4e0', 0.5), pool('h', hx, hy, 10, '#fff4e0', 0.9),
    sparkles(R, 14, 90, 60, 150, 122, '#ffffff', 2),
  ]);
}

/** WB instant 4: a great bronze bell tolling in its tower, rings of white and black light rolling out and knocking crows tumbling from the sky. */
export function iwb4() {
  const R = rng(60004);
  const tower = 'M80 126V54L100 30L120 54V126ZM86 60h28v34h-28Z';
  const bell = 'M92 88Q92 66 100 64Q108 66 108 88L112 92H88Z';
  return svg(defsWB(), [
    rect('url(#sky)'), ground(126, '#1a1420'), troop(R, 0, 70, 126, 10, '#0e0a14'), troop(R, 130, 200, 126, 10, '#0e0a14'),
    path(tower, '#2a2030', 'fill-rule="evenodd"'), path(bell, '#c8a060', `stroke="${SIL}" stroke-width=".8"`), path('M100 64v-4', 'none', `stroke="${SIL}" stroke-width="1.6"`), circ(100, 94, 2.4, SIL), stroke('M92 82h16', 0.6, '#8a6a3a'),
    ...[0, 1, 2, 3].map((k) => `<circle cx="100" cy="78" r="${24 + k * 18}" fill="none" stroke="${k % 2 ? '#2a0a3a' : '#fff4e0'}" stroke-width="${2.4 - k * 0.4}" opacity="${0.85 - k * 0.15}"/>`).join(''),
    `<g filter="url(#rim)">${crow(40, 36, 140, 0.7)}${crow(160, 28, -120, 0.7)}${crow(156, 76, 200, 0.6)}${crow(40, 80, -160, 0.6)}${crow(180, 52, 100, 0.6)}</g>`,
    sparkles(R, 10, 60, 30, 140, 110, '#ffffff', 2),
  ]);
}

/** WB instant 5: a judge on a high dais pointing his staff, black chains dragging a prisoner down into the floor. */
export function iwb5() {
  const R = rng(60005);
  const j = biped({ x: 50, ground: 88, h: 56, build: 1.0, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, 0.0, 2.0, 0.4] });
  const p = biped({ x: 140, ground: 140, h: 56, build: 1.0, stance: 0.8, armL: [-0.8, -1.0, -1.2, -2.2], armR: [0.8, -1.0, 1.2, -2.2] });
  const [hx, hy] = j.hands.R;
  return svg(defsWB(), [
    rect('url(#sky)'), path('M20 126V88H84V126Z', '#3a3040', `stroke="${SIL}" stroke-width="1"`), path('M16 88h72v-4H16Z', '#4a4050'),
    ground(126, '#2a2030'), `<ellipse cx="140" cy="127" rx="26" ry="4" fill="#06020a"/>`, pool('pit', 140, 126, 30, '#6a2a8a', 0.6),
    g('filter="url(#rim)"', [fig(j), path(hoodOf(j), SIL), stroke(`M${r1(hx)} ${r1(hy)}l26 6`, 1.8), `<g clip-path="url(#pc)">${fig(p)}</g>`]),
    `<clipPath id="pc"><rect x="0" y="0" width="200" height="127"/></clipPath>`,
    pool('st', hx + 26, hy + 6, 10, '#fff4e0', 0.9),
    ...[[124, 127, 132, 100], [156, 127, 148, 104], [140, 127, 140, 112]].map(([x0, y0, x1, y1]) => stroke(`M${x0} ${y0}L${x1} ${y1}`, 2.4, '#1a0a20') + stroke(`M${x0} ${y0}L${x1} ${y1}`, 0.6, '#c88aff', 'stroke-dasharray="2 1.4"')).join(''),
    sparkles(R, 8, 60, 70, 100, 100, '#ffffff', 2),
  ]);
}

/** WB instant 6: a towering winged figure holding scales, one pan of light and one bearing a skull, an army kneeling below. */
export function iwb6() {
  const R = rng(60006);
  const a = biped({ x: 100, ground: 96, h: 76, build: 1.0, robe: 1, armL: [1.0, 0.0, 2.2, -0.6], armR: [1.0, 0.0, 2.2, -0.6] });
  const [lx, ly] = a.hands.L, [rx, ry] = a.hands.R;
  const wl = spreadWing(a.head[0] - 6, a.shoulderY + 4, 70, 34, -1), wr = spreadWing(a.head[0] + 6, a.shoulderY + 4, 70, 34, 1);
  const pan = (x, y) => stroke(`M${r1(x)} ${r1(y)}l-6 14M${r1(x)} ${r1(y)}l6 14`, 0.6, '#c8a060') + path(`M${r1(x - 9)} ${r1(y + 14)}q9 6 18 0Z`, '#c8a060');
  return svg(defsWB(), [
    rect('url(#sky)'), pool('h', 100, 40, 70, '#fff4e0', 0.4),
    g('filter="url(#rim)"', [solid(wl + wr, '#2a2030'), fig(a), path(hoodOf(a), SIL)]),
    stroke(`M${r1(lx)} ${r1(ly)}H${r1(rx)}`, 1.2, '#c8a060'), pan(lx, ly), pan(rx, ry),
    pool('l', lx, ly + 10, 10, '#ffffff', 0.95), path(skullD(rx, ry + 8, 0.8), '#e8d8c8'), sockets(rx, ry + 8, 0.8, '#1a0a20'),
    ground(126, '#1a1420'), troop(R, 0, 200, 126, 10, '#0e0a14'),
    sparkles(R, 14, 20, 20, 180, 110, '#ffffff', 2),
  ]);
}

/* ------------------------------------------------------------------ blue-red */

/** UR instant 2: a wizard's lightning bolt forking into three branches that strike three goblins. */
export function iur2() {
  const R = rng(61002);
  const w = biped({ x: 40, ground: 126, h: 64, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [1.0, -0.4, 2.0, -0.8] });
  const [hx, hy] = w.hands.R;
  const gob = (x) => biped({ x, ground: 126, h: 28, build: 0.8, stance: 1.2, armL: [-1, -0.6, -1.6, -1.4], armR: [1, -0.6, 1.6, -1.4] });
  return svg(defsUR(), [
    rect('url(#sky)'), ground(126, '#1a1420'),
    g('filter="url(#rim)"', [fig(w), path(hoodOf(w), SIL), ...[130, 156, 182].map((x) => fig(gob(x)))]),
    zap(bolt(hx + 2, hy, 100, 80, 61021, 5, 5), 1.6), ...[130, 156, 182].map((x, i) => zap(bolt(100, 80, x, 104, 61022 + i, 4, 4), 1.1) + pool(`g${i}`, x, 104, 10, '#ffd08a', 0.8)).join(''),
    pool('h', hx, hy, 10, '#d8f0ff', 0.9),
    specks(R, 30, 0, 20, 200, 126, '#ffd08a', 0.3, 1),
  ]);
}

/** UR instant 3: a mage with both hands out, a fireball and its mirrored twin flying from her palms. */
export function iur3() {
  const R = rng(61003);
  const m = biped({ x: 100, ground: 126, h: 70, build: 0.95, robe: 1, armL: [1.0, -0.2, 2.0, -0.6], armR: [1.0, -0.2, 2.0, -0.6] });
  const [lx, ly] = m.hands.L, [rx, ry] = m.hands.R;
  return svg(defsUR(), [
    rect('url(#sky)'), ground(126, '#1a1420'),
    g('filter="url(#rim)"', [fig(m), path(hoodOf(m), SIL)]),
    beam(lx, ly, 30, 60, 1, 10, 'url(#fire)', 0.6), fireball(30, 60, 10),
    beam(rx, ry, 170, 60, 1, 10, '#8ac8ff', 0.6), `<circle cx="170" cy="60" r="18" fill="#8ac8ff" opacity=".35" filter="url(#glow)"/><circle cx="170" cy="60" r="10" fill="#d8f0ff"/><circle cx="168" cy="58" r="4" fill="#ffffff"/>`,
    stroke('M100 40v-14M94 34l6 -8 6 8', 0.8, '#d8f0ff', 'opacity=".6"'),
    pool('l', lx, ly, 8, '#ffd08a', 0.9), pool('r', rx, ry, 8, '#d8f0ff', 0.9),
    sparkles(R, 12, 20, 30, 180, 90, '#ffffff', 2),
  ]);
}

/** UR instant 4: lightning striking a warship at sea, its mast splitting in flame above the storm waves. */
export function iur4() {
  const R = rng(61004);
  return svg(defsUR(), [
    rect('url(#sky)'), path(cloud(60, 10, 60) + cloud(150, 14, 60), '#1a1430'), ground(110, '#0e1a34'),
    wave(10, 80, 112, 20, '#2a4a7a'), wave(130, 200, 112, 18, '#2a4a7a'),
    `<g transform="translate(100 104) rotate(-8)"><path d="M-36 0Q-30 12 0 12Q28 12 36 -2L40 -10L34 -4Z" fill="${SIL}"/><path d="M-10 0V-40M14 0V-24" stroke="${SIL}" stroke-width="2"/><path d="M-22 -36H2V-16H-22ZM4 -22H24V-8H4Z" fill="${SIL}"/></g>`,
    path(flames(R, 6, 84, 104, 72, 8, 18, 3, 6), 'url(#fire)'), path('M92 62l-4 -10M96 64l6 -8', 'none', `stroke="${SIL}" stroke-width="2"`),
    zap(bolt(110, 0, 94, 60, 61041, 7, 6), 1.8),
    specks(R, 40, 0, 60, 200, 120, '#d8f0ff', 0.3, 1),
  ]);
}

/** UR instant 5: an alchemist's bench exploding in colored flame, flasks bursting into shards, a robed alchemist arched backward in mid-air with arms flung up. */
export function iur5() {
  const R = rng(61005);
  const man = solid('M0 -46a5.4 5.4 0 1 0 .01 0Z' + smooth([[-6, -36], [6, -36], [9, -18], [13, 0], [-13, 0], [-9, -18]]) + taper([[-5, -34, 3], [-14, -44, 2.4], [-16, -56, 2]]) + taper([[5, -34, 3], [14, -46, 2.4], [12, -58, 2]]) + taper([[-5, 0, 3], [-9, 12, 2.4], [-7, 22, 2]]) + taper([[5, 0, 3], [11, 10, 2.4], [17, 16, 2]]) + 'M-6 -46q6 -8 12 0Z', SIL);
  const shard = (x, y, a, col) => `<path d="M0 -4L2 0L0 4L-1.4 0Z" fill="${col}" stroke="${SIL}" stroke-width=".3" transform="translate(${x} ${y}) rotate(${a})"/>`;
  const flask = (x, y, a, col) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-2 -8h4v4l4 6a4 4 0 0 1 -4 5h-4a4 4 0 0 1 -4 -5l4 -6Z" fill="${col}" stroke="${SIL}" stroke-width=".6"/><path d="M-3 4l2 -3 1 3 2 -2" stroke="${SIL}" stroke-width=".5" fill="none"/></g>`;
  const cols = ['#8ac8ff', '#c8ff6a', '#ff6a8a', '#ffd08a'];
  return svg(defsUR(), [
    rect('url(#sky)'), ground(126, '#1a1420'),
    path('M30 126V104H90V126ZM34 104v-4h52v4', '#2a1a14', `stroke="${SIL}" stroke-width="1"`),
    pool('b', 60, 94, 50, '#ffb04a', 0.8), rays(60, 94, 10, 60, 18, '#ffffff', 1, 0.5),
    path(flames(R, 8, 40, 80, 102, 10, 26, 4, 8), 'url(#fire)'), path(flames(R, 4, 50, 70, 100, 8, 20, 3, 6), '#8ac8ff', 'opacity=".8"'),
    ...Array.from({ length: 20 }, (_, i) => { const t = (i / 20) * Math.PI * 2, d = 24 + (i % 4) * 10; return shard(r1(60 + Math.cos(t) * d * 1.3), r1(90 + Math.sin(t) * d * 0.8), r1((t * 180) / Math.PI), cols[i % 4]); }).join(''),
    flask(30, 56, -40, '#8ac8ff'), flask(96, 44, 50, '#c8ff6a'),
    `<g filter="url(#rim)"><g transform="translate(150 100) rotate(68)">${man}</g></g>`,
    stroke('M112 72l14 2M108 84l16 4M114 60l12 -2', 0.9, '#ffd08a', 'opacity=".8"'),
    specks(R, 40, 10, 20, 150, 120, '#ffd08a', 0.3, 1.2),
  ]);
}

/** UR instant 6: a dragon of crackling lightning with a tapering serpent body and lightning wings, arcing over a mountain range, horned jaws open. */
export function iur6() {
  const R = rng(61006);
  const pts = Array.from({ length: 22 }, (_, i) => { const t = i / 21; return [8 + t * 128, 118 - Math.sin(t * Math.PI * 0.85) * 80]; });
  const body = taper(pts.map(([x, y], i) => [x, y, 1 + (i / 21) * 7]));
  const crack = jag(pts, 61060, 2.4);
  const [ex, ey] = pts[21], [wx, wy] = pts[13];
  const wing = (dir) => `M${r1(wx)} ${r1(wy)}L${r1(wx + dir * 20)} ${r1(wy - 34)}L${r1(wx + dir * 30)} ${r1(wy - 20)}L${r1(wx + dir * 42)} ${r1(wy - 30)}L${r1(wx + dir * 40)} ${r1(wy - 10)}L${r1(wx + dir * 52)} ${r1(wy - 14)}L${r1(wx + dir * 34)} ${r1(wy + 4)}Z`;
  const head = `<g transform="translate(${r1(ex - 4)} ${r1(ey)}) scale(1.6)"><path d="M-4 4L6 -6L20 -8L34 -4L26 0L14 2L8 6ZM8 8L22 8L32 18L18 14L6 12Z" fill="#e8f8ff" stroke="#ffffff" stroke-width=".6"/><path d="M8 -6L2 -20L12 -8ZM14 -7L16 -22L20 -8Z" fill="#e8f8ff"/><path d="M26 -2l2 3M22 -1l1 3M24 10l2 -3M20 9l1 -3" stroke="#4a6aa8" stroke-width=".6"/><circle cx="16" cy="-3" r="1.4" fill="#ff8a2a"/></g>`;
  return svg(defsUR(), [
    rect('url(#sky)'), path('M-6 126L30 80L56 104L90 60L120 96L150 70L206 120V146H-6Z', '#1a1430'), ground(126, '#120e20'),
    path(wing(-1) + wing(1), '#8ac8ff', 'opacity=".35"'), stroke(wing(-1) + wing(1), 1.2, '#d8f0ff'),
    path(body, '#8ac8ff', 'opacity=".5" filter="url(#glow)"'), path(body, '#d8f0ff'), stroke(crack, 1, '#4a6aa8'),
    `<g filter="url(#glow)" opacity=".7">${head}</g>`, head,
    zap(bolt(ex + 44, ey + 14, ex + 58, ey + 40, 61067, 4, 4), 1), zap(bolt(60, 60, 56, 104, 61065, 4, 4), 1),
    specks(R, 30, 0, 0, 200, 120, '#d8f0ff', 0.3, 1),
  ]);
}

/** UR instant 7: a mage bending a falling meteor aside with an outstretched glowing hand, its fiery trail curving away. */
export function iur7() {
  const R = rng(61007);
  const m = biped({ x: 50, ground: 126, h: 70, build: 0.95, robe: 1, armL: [-0.3, 1.1, -0.5, 2.1], armR: [0.8, -1.2, 1.6, -2.4] });
  const [hx, hy] = m.hands.R;
  const trail = 'M200 -10C170 20 120 30 110 50C104 64 120 76 150 70';
  return svg(defsUR(), [
    rect('url(#sky)'), ground(126, '#1a1420'), path('M100 126L130 90L160 110L206 80V126Z', '#120e20'),
    stroke(trail, 18, '#ff8a2a', 'opacity=".35" filter="url(#glow)"'), stroke(trail, 8, 'url(#fire)', 'opacity=".9"'),
    fireball(152, 70, 14),
    g('filter="url(#rim)"', [fig(m), path(hoodOf(m), SIL)]),
    path(`M${r1(hx)} ${r1(hy)}Q100 30 116 52`, 'none', 'stroke="#8ac8ff" stroke-width="1.4" filter="url(#glow)"'), pool('h', hx, hy, 14, '#d8f0ff', 0.95),
    glyph(112, 50, 14, '#8ac8ff', 8),
    specks(R, 40, 100, 0, 200, 120, '#ffd08a', 0.3, 1.2),
  ]);
}

/** UR instant 8+: a giant clock face split wide open in the sky, fire and lightning pouring down through the gap onto an army. */
export function iur8() {
  const R = rng(61008);
  const ticks = (cx) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `M${r1(cx + Math.cos(a) * 40)} ${r1(52 + Math.sin(a) * 40)}L${r1(cx + Math.cos(a) * 46)} ${r1(52 + Math.sin(a) * 46)}`; }).join('');
  const halfL = `<clipPath id="hl"><path d="M0 0H98L92 30L100 52L90 74L96 110H0Z"/></clipPath>`, halfR = `<clipPath id="hr"><path d="M200 0H98L92 30L100 52L90 74L96 110H200Z"/></clipPath>`;
  const face = (cx) => `<circle cx="${cx}" cy="52" r="48" fill="#1a1430" stroke="#c8a060" stroke-width="3"/>${stroke(ticks(cx), 2, '#c8a060')}`;
  return svg([...defsUR(), halfL, halfR], [
    rect('url(#sky)'),
    path('M88 0L82 30L90 52L80 74L86 110L106 110L112 74L120 52L112 30L118 0Z', '#ffd08a', 'filter="url(#glow)"'),
    `<g clip-path="url(#hl)" transform="translate(-10 0) rotate(-6 50 52)">${face(100)}${stroke('M100 52L100 18', 2.4, '#c8a060')}</g>`,
    `<g clip-path="url(#hr)" transform="translate(10 0) rotate(6 150 52)">${face(100)}${stroke('M100 52L124 60', 2.4, '#c8a060')}</g>`,
    path('M92 0L88 30L96 52L88 74L92 110L102 110L106 74L112 52L106 30L110 0Z', '#fff6c4'),
    beam(96, 100, 70, 126, 6, 30, 'url(#fire)', 0.75), beam(98, 100, 130, 126, 6, 26, 'url(#fire)', 0.7),
    zap(bolt(96, 70, 40, 126, 61081, 6, 6), 1.4), zap(bolt(100, 80, 160, 126, 61082, 6, 6), 1.4),
    ground(126, '#1a1420'), troop(R, 0, 200, 126, 10, '#0e0a14'),
    path(flames(R, 8, 50, 150, 126, 8, 20, 4, 7), 'url(#fire)'),
    specks(R, 40, 0, 0, 200, 120, '#ffd08a', 0.3, 1.2),
  ]);
}

/* ------------------------------------------------------------------ black-green */

/** BG instant 1: a cluster of toadstools puffing a cloud of glowing poison spores over a cornered rat. */
export function ibg1() {
  const R = rng(62001);
  const shroom = (x, h, w) => path(`M${x - 2} 126V${126 - h}h4V126Z`, '#c8c0a0') + path(`M${x - w} ${126 - h}q${w} ${-w * 1.2} ${w * 2} 0Z`, '#6a2a4a', `stroke="${SIL}" stroke-width=".6"`);
  const rat = solid(smooth([[134, 124], [136, 114], [148, 110], [160, 112], [166, 118], [172, 121], [164, 124]]) + 'M158 110a3.4 3.4 0 1 0 .01 0Z' + taper([[140, 122, 2.4], [138, 127, 1.6]]) + taper([[156, 122, 2.4], [158, 127, 1.6]]), SIL) + stroke('M135 122q-14 2 -24 -6', 1.2);
  return svg(defsBG(), [
    rect('url(#sky)'), ground(126, '#1a1a10'),
    shroom(60, 30, 14), shroom(80, 20, 10), shroom(44, 18, 9),
    path(cloud(100, 90, 26) + cloud(130, 100, 20), '#a8ff6a', 'opacity=".35" filter="url(#smoke)"'),
    specks(R, 50, 60, 60, 160, 120, '#c8ff8a', 0.4, 1.2),
    g('filter="url(#rim)"', [rat]), eye(163, 116, 0.7, '#ffe04a'),
    ...[[56, 96], [76, 104], [40, 108]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#f0e0d0"/>`).join(''),
  ]);
}

/** BG instant 2: a huge spider dropping on a silk thread onto a sleeping traveler by a dying campfire. */
export function ibg2() {
  const R = rng(62002);
  return svg(defsBG(), [
    rect('url(#sky)'), g('', Array.from({ length: 7 }, (_, i) => oak(R, i * 32, 126, between(R, 40, 60), '#0e160a'))), ground(126, '#1a1a10'),
    path('M80 126c4 -8 24 -10 40 -8c8 2 14 4 16 8Z', SIL), circ(78, 121, 5, SIL),
    path(flames(R, 3, 140, 150, 126, 4, 8, 2, 4), 'url(#fire)'), pool('f', 145, 122, 14, '#ffb04a', 0.6),
    stroke('M100 0V60', 0.5, '#e8f0d0'),
    `<g filter="url(#rim)">${spider(100, 70, 1.4)}</g>`, eye(97, 64, 0.8, '#ff4a3a'), eye(103, 64, 0.8, '#ff4a3a', -1),
    specks(R, 16, 0, 0, 200, 120, '#d8f0b0', 0.3, 0.8, 0.6),
  ]);
}

/** BG instant 3: a helmed warrior sunk waist-deep in swamp water, one arm flung up in panic, as a gnarled brown hand of roots rises behind him and grips his shoulder. */
export function ibg3() {
  const R = rng(62003);
  const wy = 104;
  const k = biped({ x: 70, ground: 146, h: 96, build: 1.1, stance: 0.6, armL: [0.9, -0.8, 1.3, -2.4], armR: [0.9, 0.4, 1.9, 0.6] });
  const u = k.unit, sx = k.head[0] + u * 1.0, sy = k.shoulderY - 1;
  const arm = taper([[160, wy + 4, 13], [160, 70, 10], [146, 40, 8], [122, 26, 6.4], [sx + 12, sy - 14, 5.4]]);
  const fingers = [0, 1, 2, 3].map((i) => taper([[sx + 12, sy - 14, 3.4], [sx + 4 - i * 3, sy - 12 + i * 1.6, 2.8], [sx - 2 - i * 3, sy - 4 + i * 1.6, 2.2], [sx - i * 3, sy + 3 + i * 1.6, 1.4]])).join('') + taper([[sx + 14, sy - 10, 3], [sx + 16, sy, 2], [sx + 12, sy + 5, 1.4]]);
  const bark = 'M156 96l6 -10M154 76l8 -6M142 42l8 6M128 30l4 8';
  return svg([...defsBG(), lin('swamp', [[0, '#3a5a2a'], [1, '#0e1a0a']], 0, 1), `<clipPath id="bog"><rect x="-10" y="-10" width="220" height="${wy + 1}"/></clipPath>`], [
    rect('url(#sky)'), path('M-6 104H206V146H-6Z', 'url(#swamp)'), path('M0 104q20 -4 40 0q20 4 40 0q20 -4 40 0q20 4 40 0q20 -4 40 0', 'none', 'stroke="#a8c86a" stroke-width=".8" opacity=".7"'),
    path('M10 104l-2 -20M14 104l2 -16M186 104l3 -14M30 104l-1 -12', 'none', 'stroke="#1e2a10" stroke-width="1.4"'),
    g('filter="url(#rim)"', [`<g clip-path="url(#bog)">${fig(k)}${path(helmOf(k) + `M${r1(k.head[0])} ${r1(k.head[1] - u * 0.9)}c-2 -6 -10 -8 -16 -2c5 -1 10 0 14 4Z`, SIL)}</g>`]),
    stroke(`M${r1(k.head[0] - u * 0.45)} ${r1(k.head[1])}h${r1(u * 0.9)}`, 0.8, '#d8f0b0'),
    path(arm + fingers, '#6a4a28', 'stroke="#2a1a0a" stroke-width=".8"'), stroke(bark, 1, '#3a2a14'),
    `<ellipse cx="70" cy="${wy + 1}" rx="22" ry="2.8" fill="none" stroke="#a8c86a" stroke-width=".9"/><ellipse cx="160" cy="${wy + 1}" rx="14" ry="2.4" fill="none" stroke="#a8c86a" stroke-width=".8"/>`,
    stroke('M30 100q-4 -4 0 -8M110 100q4 -4 0 -8', 0.7, '#a8c86a', 'opacity=".6"'),
    specks(R, 20, 0, 0, 200, 100, '#d8f0b0', 0.3, 0.8, 0.6), specks(R, 14, 0, 106, 200, 140, '#a8c86a', 0.3, 0.8, 0.5),
  ]);
}

/** BG instant 4: a rotting treant with skulls in its bark pressing a knight flat on his back into the mud with the end of its branch arm. */
export function ibg4() {
  const R = rng(62004);
  const trunk = taper([[160, 132, 34], [156, 84, 26], [152, 40, 20]]) + 'M138 132l-14 6 18 -2ZM180 132l14 6 -18 -2Z';
  const arms = taper([[142, 62, 11], [122, 74, 9], [100, 92, 8], [88, 108, 8]]) + taper([[170, 56, 8], [186, 40, 6], [196, 24, 4]]) + taper([[150, 40, 6], [138, 22, 4], [128, 10, 2]]) + taper([[156, 40, 6], [164, 18, 4], [158, 4, 2]]) + taper([[88, 108, 5], [80, 114, 3]]) + taper([[88, 108, 5], [94, 114, 3]]);
  const knight = 'M58 114a6 6 0 0 1 12 0v6h-12ZM70 110h26q4 0 4 5v6h-30Z' + taper([[100, 113, 4.4], [126, 116, 3.4]]) + taper([[100, 118, 4.4], [126, 121, 3.4]]) + 'M124 108h5v10h-5ZM124 115h5v7h-5Z' + taper([[74, 112, 3], [66, 104, 2.4], [60, 98, 2]]) + taper([[92, 116, 3], [104, 122, 2.4]]);
  return svg(defsBG(), [
    rect('url(#sky)'), ground(120, '#2a2414'),
    g('filter="url(#rim)"', [solid(knight, SIL), `<circle cx="48" cy="114" r="8" fill="#3a2a1a" stroke="${SIL}" stroke-width="1.2"/>`, solid(trunk + arms, '#1e1a10')]),
    stroke('M60 116h8', 0.8, '#d8f0b0'),
    stroke('M154 120v-30M160 110v-24M150 80q4 -6 8 0M156 60v-12', 0.8, '#4a3a20'),
    ...[[152, 74, 1], [160, 98, 0.9]].map(([x, y, s]) => path(skullD(x, y, s), '#c8c0a0') + sockets(x, y, s, '#3a1a0a')).join(''),
    path('M142 50q12 -6 24 0l-4 6h-16Z', '#0a0a06'), eye(148, 50, 1.3, '#a8ff4a'), eye(160, 50, 1.3, '#a8ff4a', -1),
    path('M40 124q10 -4 20 -1M56 122l-6 -5 8 2M100 124q10 -4 20 0', 'none', 'stroke="#4a3a20" stroke-width="1.4"'),
    ...[[54, 102], [104, 100], [78, 98]].map(([x, y]) => path(`M${x} ${y}l3 -2 2 3 -3 2Z`, '#4a3a20')).join(''),
    specks(R, 20, 0, 0, 200, 110, '#d8f0b0', 0.3, 0.8, 0.6),
  ]);
}

/** BG instant 5: a black locust swarm stripping a wheat field to bare stubble as a farmer runs for his life, scythe dropped behind. */
export function ibg5() {
  const R = rng(62005);
  const f = biped({ x: 0, ground: 0, h: 46, build: 1.0, stance: 1.9, armL: [-0.9, 0.4, -0.6, 1.4], armR: [0.9, -0.2, 1.4, -1.0] });
  return svg(defsBG(), [
    rect('url(#sky)'), ground(126, '#3a3a1a'),
    path(Array.from({ length: 34 }, (_, i) => { const x = 120 + i * 2.4, h = between(R, 8, 14); return `M${r1(x)} 126V${r1(126 - h)}l1 -3 1 3V126Z`; }).join(''), '#c8b060'),
    path(Array.from({ length: 38 }, (_, i) => { const x = i * 3.2, h = between(R, 1, 3); return `M${r1(x)} 126V${r1(126 - h)}h1V126Z`; }).join(''), '#6a5a28'),
    path(cloud(50, 70, 60) + cloud(90, 50, 40), '#0a0a06', 'opacity=".6" filter="url(#smoke)"'),
    path(Array.from({ length: 150 }, () => { const x = between(R, 0, 136), y = between(R, 20, 122); return `M${r1(x)} ${r1(y)}l2 -1 2 1 -2 1Z`; }).join(''), SIL),
    `<g filter="url(#rim)"><g transform="translate(160 126) rotate(14)">${fig(f)}${path(`M${r1(f.head[0] - 7)} ${r1(f.head[1] - 2)}h14l-3 -3h-8Z`, SIL)}</g></g>`,
    path('M118 126l18 -6M134 120q4 -8 -4 -10', 'none', `stroke="${SIL}" stroke-width="1.4"`),
    stroke('M140 100h-8M138 108h-10M142 92h-6', 0.8, '#d8f0b0', 'opacity=".6"'),
    specks(R, 20, 0, 0, 200, 110, '#d8f0b0', 0.3, 0.8, 0.6),
  ]);
}

/** BG instant 6: a giant swamp serpent rising out of black water to swallow a small boat whole. */
export function ibg6() {
  const R = rng(62006);
  const body = taper([[40, 130, 20], [50, 90, 18], [80, 56, 14], [110, 48, 12]]);
  const jaw = 'M106 40L140 30L150 36L130 44ZM108 54L140 60L148 54L130 50Z';
  return svg(defsBG(), [
    rect('url(#sky)'), moon(170, 22, 10, '#d8f0b0', 2), ground(112, '#0e140a'),
    g('filter="url(#rim)"', [path(body + jaw, SIL), path('M104 40l-2 -10 8 6Z', SIL)]),
    path('M116 44l2 4 2 -4M124 42l2 4 2 -4M118 54l2 -4 2 4M126 56l2 -4 2 4', 'none', 'stroke="#f0e8d0" stroke-width=".8"'), eye(110, 42, 1.2, '#c8ff4a'),
    boat(140, 46, 0.7, 20), pool('m', 140, 48, 16, '#c8ff4a', 0.3),
    `<ellipse cx="44" cy="113" rx="30" ry="4" fill="none" stroke="#a8c86a" stroke-width=".8"/>`, path('M0 112q20 -6 40 0q20 6 40 0', 'none', 'stroke="#4a5a2a" stroke-width="1"'),
    specks(R, 30, 20, 40, 120, 112, '#d8f0b0', 0.3, 1),
  ]);
}

/** BG instant 7: a colossal corpse-flower blooming over a battlefield, skull-faced petals, vines dragging soldiers into it. */
export function ibg7() {
  const R = rng(62007);
  const petals = Array.from({ length: 7 }, (_, i) => { const a = -Math.PI + (i / 6) * Math.PI; return `<g transform="rotate(${r1((a * 180) / Math.PI + 90)} 100 76)"><path d="M92 76Q100 30 108 76Z" fill="#4a1a3a" stroke="${SIL}" stroke-width="1"/></g>`; }).join('');
  return svg(defsBG(), [
    rect('url(#sky)'), ground(126, '#1a1a10'),
    path(taper([[100, 130, 14], [100, 76, 10]]), '#1e2a10'), petals, circ(100, 76, 12, '#2a0a1a'), pool('c', 100, 76, 16, '#c8ff4a', 0.6),
    path(skullD(100, 74, 1.2), '#c8c0a0'), sockets(100, 74, 1.2, '#2a0a1a'),
    path(tendrils(100, 128, 7, 70, 62071, 3), '#1e2a10', 'stroke="#a8c86a" stroke-width=".5"'),
    ...[[40, 110, -70], [160, 112, 70], [70, 120, -40]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${fig(biped({ x, ground: y, h: 22, stance: 1.4, armL: [-1.2, -0.6, -2, -1.4], armR: [1.2, -0.6, 2, -1.4] }))}</g>`).join(''),
    troop(R, 0, 30, 126, 10, '#0a0a06'), troop(R, 176, 200, 126, 10, '#0a0a06'),
    path(cloud(100, 40, 30), '#a8ff6a', 'opacity=".2" filter="url(#smoke)"'), specks(R, 30, 40, 20, 160, 110, '#c8ff8a', 0.4, 1.2),
  ]);
}
