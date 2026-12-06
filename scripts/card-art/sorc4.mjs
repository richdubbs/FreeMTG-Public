// Sorceries, part 4: two-color white-black and blue-red, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, fireGrad, flames } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, glyph, vortex, rays, sparkles, troop } from './spellkit.mjs';

const base = (stops, rimC) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4)];
const defsWB = () => base([[0, '#120820'], [0.55, '#4a2a5e'], [1, '#e8c47a']], '#ffe6b0');
const defsUR = () => base([[0, '#050e26'], [0.55, '#22407a'], [1, '#e8642a']], '#a8d8ff');
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const GOLD = '#ffe08a', VIO = '#a868e8', ICE = '#8ad0ff';

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy, h, build: 0.95, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
const halo = (x, y, r, col = GOLD) => circ(x, y, r, 'none', `stroke="${col}" stroke-width="${r1(r * 0.5)}" opacity=".35" filter="url(#glow)"`) + circ(x, y, r, 'none', `stroke="${col}" stroke-width="${r1(Math.max(0.8, r * 0.16))}"`);
const wisp = (x, y, s, col, a = 0) => { const d = 'M-4 20Q-8 6 -5 -4Q-4 -10 0 -12Q4 -10 5 -4Q8 6 4 20Q2 14 0 20Q-2 14 -4 20Z'; return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity=".8"><path d="${d}" fill="${col}" filter="url(#glow)"/><path d="${d}" fill="#fff8f0" opacity=".7"/><circle cx="0" cy="-14" r="3.4" fill="#fff8f0"/><circle cx="0" cy="-14" r="5" fill="${col}" opacity=".4"/></g>`; };
const candle = (x, y, h) => path(`M${x - 1.6} ${y}v${-h}h3.2v${h}Z`, '#e8dcc0', `stroke="${SIL}" stroke-width=".4"`) + path(`M${x} ${y - h - 6}q2.4 3.6 0 6q-2.4 -2.4 0 -6Z`, GOLD) + circ(x, y - h - 3, 4, GOLD, 'opacity=".3" filter="url(#glow)"');
const archWin = (x, y, w, h, fill) => path(`M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}Z`, fill);
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const stormOrb = (x, y, r, seed) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 2)}" fill="${ICE}" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#d8f0ff"/>` + [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2 + 0.4; return zap(bolt(x, y, x + Math.cos(a) * r * 2.6, y + Math.sin(a) * r * 2.6, seed + i, 3, r * 0.5), 0.6); }).join('');
const meteor = (x, y, r, dx, dy) => path(`M${r1(x - r)} ${r1(y)}L${r1(x - dx)} ${r1(y - dy)}L${r1(x + r * 0.4)} ${r1(y - r)}Z`, 'url(#fire)', 'opacity=".75"') + fireball(x, y, r);

/* ------------------------------------------------------------------ white-black */

/** WB sorcery 2: a hooded penitent kneeling at a crypt altar, one hand on a skull and the other raised in a golden oath, violet smoke curling up from the skull. */
export function swb2() {
  const R = rng(91002);
  const k = kneelR(78, 124, 46, 1, { armL: [0.2, -1.0, 0.1, -2.3], armR: [1.0, 0.8, 2.6, 0.6] });
  const [lx, ly] = k.b.hands.L;
  return svg(defsWB(), [
    rect('url(#sky)'), path('M-6 -6H206V124H-6Z', '#24162e'), stroke('M0 40H200M0 84H200M40 0V40M120 0V40M80 40V84M160 40V84', 0.6, '#36243f'),
    archWin(150, 14, 30, 60, GOLD), stroke('M165 14V74M150 44H180', 1.4, '#24162e'), pool('w', 165, 44, 40, GOLD, 0.35), beam(165, 50, 110, 120, 8, 26, '#ffe8b0', 0.22),
    ground(124, '#150c1c'), path('M100 98h52v4h-52ZM104 102h44v22h-44Z', '#3a2a46', `stroke="${SIL}" stroke-width=".8"`), stroke('M112 110h28M112 116h28', 0.6, '#5a4070'),
    path(cloud(112, 80, 10) + cloud(118, 66, 8) + cloud(110, 54, 6), VIO, 'opacity=".5" filter="url(#smoke)"'), stroke('M108 90q-6 -10 2 -18q8 -8 0 -18', 1.2, VIO, 'opacity=".7"'),
    path(skullD(108, 94, 0.6), '#e8dcc0'), sockets(108, 94, 0.6, '#8a3ad8'), candle(132, 98, 10), candle(142, 98, 14),
    pool('h', lx, ly - 4, 18, GOLD, 0.7),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, 1), SIL)]),
    path(sparkle(lx, ly - 6, 5), '#fff8e0'), rays(lx, ly - 6, 6, 12, 8, GOLD, 0.6, 0.8),
    specks(R, 16, 90, 40, 150, 100, VIO, 0.3, 1, 0.7), sparkles(R, 6, 60, 20, 110, 90, GOLD, 1.6),
  ]);
}

/** WB sorcery 3: a hooded inquisitor holding up a lantern and pointing at a bound, kneeling heretic in a gothic hall, a golden sun-wheel blazing on the wall above. */
export function swb3() {
  const R = rng(91003);
  const inq = robed(136, 124, 66, { armL: [0.9, 0.3, 2.1, 0.0], armR: [0.7, -0.5, 0.6, -1.9] }, -1);
  const acc = kneelR(66, 124, 42, 1, { armL: [-0.7, 0.9, -1.4, 1.5], armR: [0.4, 1.0, 0.6, 1.6] });
  const [rx, ry] = inq.b.hands.R;
  const [ax, ay] = acc.b.hands.R;
  return svg(defsWB(), [
    rect('url(#sky)'), path('M-6 -6H206V124H-6Z', '#1e1228'),
    ...[10, 62, 114, 166].map((x) => archWin(x, 10, 24, 80, '#3a2450')).join(''), ...[4, 56, 108, 160, 196].map((x) => path(`M${x - 3} 0h6v124h-6Z`, '#140a1c')).join(''),
    glyph(100, 34, 18, GOLD, 12), pool('sun', 100, 34, 30, GOLD, 0.55), rays(100, 34, 19, 28, 16, GOLD, 1, 0.7),
    beam(100, 40, 66, 120, 6, 22, '#ffe8b0', 0.25), ground(124, '#120a18'),
    stroke(`M${ax} ${ay}Q${ax - 10} ${ay + 10} 30 122`, 1.2, '#8a7a9a', 'stroke-dasharray="2 1.2"'), path('M26 124V96h6v28Z', '#2a1a34'),
    g('filter="url(#rim)"', [acc.svg, inq.svg, path(`M${r1(rx)} ${r1(ry)}v4`, 'none', `stroke="${SIL}" stroke-width="1"`)]),
    pool('l', rx, ry + 8, 16, GOLD, 0.8), path(`M${r1(rx - 3)} ${r1(ry + 4)}h6l1 8h-8Z`, '#ffe9a0', `stroke="${SIL}" stroke-width=".8"`), circ(rx, ry + 8, 1.6, '#fff'),
    specks(R, 14, 40, 60, 150, 120, VIO, 0.3, 1, 0.7), sparkles(R, 6, 60, 10, 140, 70, GOLD, 1.6),
  ]);
}

/** WB sorcery 4: a priestess in a candlelit crypt lifting both hands as a haloed skeleton knight sits up out of its open stone tomb, raising its sword. */
export function swb4() {
  const R = rng(91004);
  const pr = robed(40, 124, 58, { armL: [-0.6, -0.7, -1.4, -1.6], armR: [0.9, -0.6, 1.9, -1.4] });
  const kn = biped({ x: 112, ground: 128, h: 54, build: 1.05, armL: [1.0, 0.6, 1.6, 1.4], armR: [0.7, -0.9, 1.1, -2.0] });
  const u = kn.unit, [hx, hy] = kn.head, [sx, sy] = kn.hands.R;
  const tomb = 'M78 106h76v18h-76Z';
  return svg(defsWB(), [
    rect('url(#sky)'), path('M-6 -6H206V124H-6Z', '#22142c'),
    ...[0, 60, 120, 180].map((x) => path(`M${x} 124V20Q${x + 30} -10 ${x + 60} 20`, 'none', 'stroke="#3a2648" stroke-width="5"')).join(''),
    ground(124, '#140a1a'), candle(168, 124, 18), candle(178, 124, 12), candle(10, 124, 14),
    pool('t', 112, 90, 40, GOLD, 0.45), beam(48, 76, 104, 84, 2, 10, GOLD, 0.35), beam(62, 80, 104, 84, 2, 8, GOLD, 0.3),
    path('M72 104l84 -16l2 6l-84 16Z', '#3a2a46', `stroke="${SIL}" stroke-width=".8"`),
    `<clipPath id="tc"><rect x="-10" y="-10" width="220" height="108"/></clipPath>`,
    halo(hx, hy, u * 1.1),
    g('filter="url(#rim)"', [pr.svg, `<g clip-path="url(#tc)">${fig(kn)}${path(blade(sx, sy, -84, u * 3.6, u * 0.4), SIL)}</g>`]),
    path(tomb, '#4a3858', `stroke="${SIL}" stroke-width="1"`), stroke('M84 114h64M116 108v14', 0.8, '#6a5280'),
    path(skullD(hx, hy - 1, u * 0.12), '#e8dcc0'), sockets(hx, hy - 1, u * 0.12, VIO), stroke(`M${r1(hx - 3)} ${r1(kn.shoulderY + 4)}q3 1.4 6 0M${r1(hx - 3)} ${r1(kn.shoulderY + 7)}q3 1.4 6 0M${r1(hx - 3)} ${r1(kn.shoulderY + 10)}q3 1.4 6 0`, 0.7, '#d8c8b0'),
    specks(R, 20, 70, 40, 160, 104, GOLD, 0.3, 1, 0.8), sparkles(R, 8, 70, 30, 160, 90, '#fff8e0', 1.8),
    path(cloud(30, 124, 18) + cloud(160, 126, 20), VIO, 'opacity=".35" filter="url(#smoke)"'),
  ]);
}

/** WB sorcery 5: a towering hooded judge holding up great scales, a gleaming golden soul rising from one pan while a skull drags the other down toward a violet abyss. */
export function swb5() {
  const R = rng(91005);
  const j = robed(100, 128, 84, { armL: [0.9, 0.9, 1.2, 1.9], armR: [0.4, -1.4, 0.0, -2.8] });
  const [hx, hy] = j.b.hands.R;
  const by = hy - 3, L = [hx - 40, by + 8], Rt = [hx + 40, by - 8];
  const pan = ([x, y], d) => `M${r1(x)} ${r1(y)}L${r1(x - 10)} ${r1(y + d)}M${r1(x)} ${r1(y)}L${r1(x + 10)} ${r1(y + d)}`;
  const dish = ([x, y], d) => path(`M${r1(x - 12)} ${r1(y + d)}Q${r1(x)} ${r1(y + d + 7)} ${r1(x + 12)} ${r1(y + d)}Z`, SIL);
  return svg(defsWB(), [
    rect('url(#sky)'), pool('sun', 100, 30, 46, GOLD, 0.55), rays(100, 30, 20, 70, 24, GOLD, 0.8, 0.4),
    ridge(R, 112, 4, 6, '#3a2448'), path('M14 128Q30 112 58 118Q60 128 14 128Z', '#0a0410'), pool('ab', 34, 124, 30, VIO, 0.7), ground(128, '#1a0e22'),
    path(cloud(30, 100, 14) + cloud(46, 108, 12), VIO, 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [j.svg, stroke(`M${r1(L[0])} ${r1(L[1])}L${r1(Rt[0])} ${r1(Rt[1])}`, 2, SIL), stroke(`M${r1(hx)} ${r1(hy)}v-10`, 2, SIL), circ(hx, hy - 11, 2.2, SIL), stroke(pan(L, 22) + pan(Rt, 22), 0.6, SIL), dish(L, 22), dish(Rt, 22)]),
    path(skullD(L[0], L[1] + 16, 0.6), '#e8dcc0'), sockets(L[0], L[1] + 16, 0.6, '#8a3ad8'),
    pool('soul', Rt[0], Rt[1] + 6, 18, GOLD, 0.9), wisp(Rt[0], Rt[1] + 8, 0.6, '#ffc040'), wisp(Rt[0] + 12, Rt[1] - 18, 0.4, GOLD, 10), wisp(Rt[0] - 4, Rt[1] - 34, 0.3, GOLD, -8),
    wisp(28, 110, 0.4, VIO, 170), wisp(44, 116, 0.32, VIO, 190), stroke(`M${r1(L[0])} ${r1(L[1] + 30)}q-6 10 -2 20`, 1, VIO, 'opacity=".6"'),
    sparkles(R, 10, 130, 10, 190, 80, '#fff8e0', 2), specks(R, 16, 10, 90, 70, 128, VIO, 0.3, 1.1, 0.8),
  ]);
}

/** WB sorcery 6: a procession of haloed skeleton knights marching out of a glowing cathedral door, one carrying a tall banner, under a violet dusk. */
export function swb6() {
  const R = rng(91006);
  const knights = [
    { x: 46, gy: 126, h: 52, armL: [-0.6, 0.8, -1.0, 1.8], armR: [0.4, -0.6, 0.5, -1.6], kind: 'banner' },
    { x: 104, gy: 120, h: 46, armL: [0.6, 0.8, 0.9, 1.8], armR: [0.9, -0.4, 1.6, -1.2], kind: 'sword' },
    { x: 156, gy: 128, h: 54, armL: [-0.8, 0.6, -1.4, 0.9], armR: [0.4, 1.0, 0.7, 2.0], kind: 'shield' },
  ];
  const parts = [], lights = [];
  knights.forEach((k) => {
    const b = biped({ x: k.x, ground: k.gy, h: k.h, build: 1.0, stance: 1.0, armL: k.armL, armR: k.armR });
    const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R, [lx, ly] = b.hands.L;
    let extra = path(helmOf(b), SIL);
    if (k.kind === 'banner') extra += stroke(`M${r1(rx)} ${r1(ry + u * 2.4)}V${r1(ry - u * 3.2)}`, 1.4, SIL) + path(`M${r1(rx)} ${r1(ry - u * 3.2)}h${r1(u * 2.6)}v${r1(u * 3.2)}l${r1(-u * 1.3)} ${r1(-u * 0.8)}l${r1(-u * 1.3)} ${r1(u * 0.8)}Z`, SIL);
    if (k.kind === 'sword') extra += path(blade(rx, ry, -40, u * 3, u * 0.35), SIL);
    if (k.kind === 'shield') extra += path(`M${r1(lx - u * 0.9)} ${r1(ly - u * 1.2)}h${r1(u * 1.8)}v${r1(u * 1.4)}q0 ${r1(u)} ${r1(-u * 0.9)} ${r1(u * 1.4)}q${r1(-u * 0.9)} ${r1(-u * 0.4)} ${r1(-u * 0.9)} ${r1(-u * 1.4)}Z`, SIL);
    parts.push(fig(b) + extra);
    lights.push(halo(hx, hy - u * 0.4, u * 0.9));
    lights.push(sockets(hx, hy + u * 0.05, u * 0.11, VIO) + stroke(`M${r1(hx - u * 0.5)} ${r1(b.shoulderY + u * 0.8)}q${r1(u * 0.5)} ${r1(u * 0.35)} ${r1(u)} 0M${r1(hx - u * 0.5)} ${r1(b.shoulderY + u * 1.4)}q${r1(u * 0.5)} ${r1(u * 0.35)} ${r1(u)} 0M${r1(hx)} ${r1(b.shoulderY)}v${r1(u * 2.2)}`, 0.7, '#e8d8b8'));
    if (k.kind === 'banner') lights.push(path(`M${r1(rx + u * 1.3)} ${r1(ry - u * 2.6)}l${r1(u * 0.5)} ${r1(u * 0.8)}l${r1(-u * 0.5)} ${r1(u * 0.8)}l${r1(-u * 0.5)} ${r1(-u * 0.8)}Z`, GOLD));
  });
  return svg(defsWB(), [
    rect('url(#sky)'), moon(170, 22, 8, '#f0e0ff', 2),
    path('M60 124V40l10 -10V14l8 -12 8 12v16l10 10v84Z', '#2a1a38'), path('M100 124V60l8 -10 8 10v64ZM34 124V64l8 -10 8 10v60Z', '#24162e'),
    archWin(68, 70, 20, 54, GOLD), pool('door', 78, 100, 40, GOLD, 0.6), archWin(74, 26, 8, 14, GOLD), beam(78, 110, 120, 128, 6, 30, '#ffe8b0', 0.2),
    ground(124, '#1a0e22'), path(cloud(20, 128, 20) + cloud(90, 130, 26) + cloud(170, 130, 22), VIO, 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', parts), ...lights,
    specks(R, 18, 0, 50, 200, 126, VIO, 0.3, 1, 0.7), sparkles(R, 6, 50, 60, 110, 120, GOLD, 1.6),
  ]);
}

/** WB sorcery 7: a winged angel of death with a scythe hovering over a vast graveyard, golden souls rising from the graves toward her while a far village sleeps. */
export function swb7() {
  const R = rng(91007);
  const an = robed(100, 92, 56, { armL: [0.9, -0.2, 1.4, -1.2], armR: [1.0, 0.2, 1.8, -0.6] });
  const [lx, ly] = an.b.hands.L, u = an.b.unit;
  const scythe = stroke(`M${r1(lx + 2)} ${r1(ly + 30)}L${r1(lx - 2)} ${r1(ly - 22)}`, 1.6, SIL) + path(`M${r1(lx - 2)} ${r1(ly - 24)}q30 -8 40 18q-18 -12 -40 -12Z`, SIL);
  const graves = Array.from({ length: 9 }, (_, i) => { const x = 10 + i * 22 + between(R, -3, 3), y = 118 + (i % 2) * 6, s = i % 3 === 0; return s ? `M${r1(x - 1.2)} ${y}v-14h2.4v14ZM${r1(x - 5)} ${y - 10}h10v2.4h-10Z` : `M${r1(x - 4)} ${y}v-8a4 4 0 0 1 8 0v8Z`; }).join('');
  return svg(defsWB(), [
    rect('url(#sky)'), path(cloud(30, 20, 36) + cloud(170, 16, 40), '#2a1838', 'opacity=".85"'), pool('gap', 100, 30, 60, GOLD, 0.5),
    ridge(R, 104, 3, 6, '#3a2648'), path('M150 104V96h4v-6l3 -4 3 4v6h6v8ZM168 104v-5h8v5ZM132 104v-4h8v4Z', '#2a1a34'), path('M154 98h2v2h-2Z', GOLD),
    ground(112, '#1e1226'), path(graves, '#3a2a48', `stroke="${SIL}" stroke-width=".6"`),
    ...[[30, 96, 0.4], [60, 80, 0.35], [140, 84, 0.4], [170, 100, 0.32], [86, 104, 0.3], [116, 100, 0.34]].map(([x, y, s]) => wisp(x, y, s, GOLD, (100 - x) * 0.3)).join(''),
    stroke('M30 110q4 -10 0 -14M60 96q6 -10 2 -18M140 100q-6 -10 -2 -18M170 116q-2 -8 0 -12', 1, GOLD, 'opacity=".4"'),
    g('filter="url(#rim)"', [path(spreadWing(96, an.b.shoulderY + 2, 62, 34, -1, 7) + spreadWing(104, an.b.shoulderY + 2, 62, 34, 1, 7), SIL), an.svg, scythe]),
    halo(an.b.head[0], an.b.head[1] - u * 0.2, u * 1.1), path(cloud(100, 100, 18), VIO, 'opacity=".5" filter="url(#smoke)"'),
    sparkles(R, 14, 0, 10, 200, 100, '#fff8e0', 2), specks(R, 20, 0, 90, 200, 130, VIO, 0.3, 1, 0.7),
  ]);
}

/** WB sorcery 8+: a colossal hooded judge looming over the mountains with a sun-sized halo, driving a blazing golden sword into the earth before a tiny cathedral town as violet cracks split the land. */
export function swb8() {
  const R = rng(91008);
  const t = robed(100, 172, 160, { armL: [-0.2, 1.1, -0.75, 1.6], armR: [-0.2, 1.1, -0.75, 1.6] });
  const [hx, hy] = t.b.head, u = t.b.unit, [px, py] = t.b.hands.L;
  const sx = 100;
  const cracks = [[-60, 12], [-30, 18], [0, 20], [34, 16], [64, 10]].map(([dx, dy], i) => bolt(sx, 118, sx + dx, 118 + dy, 9100 + i, 4, 3)).join('');
  return svg(defsWB(), [
    rect('url(#sky)'), halo(hx, hy, u * 2.6), pool('sun', hx, hy, u * 4.2, GOLD, 0.6), rays(hx, hy, u * 2.8, u * 6, 28, GOLD, 0.8, 0.45),
    path(cloud(20, 60, 40) + cloud(186, 54, 44), '#3a2048', 'opacity=".8"'),
    g('filter="url(#rim)"', [t.svg]),
    path(`M${r1(hx - u * 0.4)} ${r1(hy + u * 0.05)}l${r1(u * 0.28)} ${r1(u * 0.08)}l${r1(-u * 0.26)} ${r1(u * 0.06)}ZM${r1(hx + u * 0.4)} ${r1(hy + u * 0.05)}l${r1(-u * 0.28)} ${r1(u * 0.08)}l${r1(u * 0.26)} ${r1(u * 0.06)}Z`, GOLD), circ(hx, hy + u * 0.1, u * 0.6, GOLD, 'opacity=".12" filter="url(#glow)"'),
    ridge(R, 98, 5, 5, '#2a1a36'), ridge(R, 108, 3, 7, '#1e1228'), ground(118, '#160c1e'),
    path(`M${sx - 6} 118V${r1(py + 6)}h12V118Z`, GOLD, 'opacity=".5" filter="url(#glow)"'), path(`M${sx - 2.6} 116V${r1(py + 6)}h5.2V116l-2.6 4Z`, '#fff4c8'), path(`M${sx - 13} ${r1(py + 5)}h26v3h-26Z`, GOLD), circ(px + u * 0.4, py - 2, 3, GOLD),
    beam(sx, py, sx, 118, 4, 14, '#ffe8b0', 0.25),
    stroke(cracks, 3, VIO, 'opacity=".6" filter="url(#glow)"'), stroke(cracks, 1, '#e8c8ff'),
    path('M24 118V108h4v-8l3 -5 3 5v8h5v-4l3 -3 3 3v12ZM146 118v-8h5v-6l3 -4 3 4v6h6v8ZM170 118v-5h8v5Z', '#2a1a34'), path('M30 108h2v2h-2ZM152 108h2v2h-2Z', GOLD),
    troop(R, 54, 80, 118, 5, '#0e0814'), troop(R, 118, 140, 118, 5, '#0e0814'),
    sparkles(R, 14, 0, 0, 200, 90, '#fff8e0', 2), specks(R, 20, 0, 110, 200, 138, VIO, 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ blue-red */

/** UR sorcery 1: a goggled young inventor in a lamp-lit workshop holding a copper rod toward a humming coil on the workbench as blue sparks leap between them. */
export function sur1() {
  const R = rng(92001);
  const b = biped({ x: 62, ground: 124, h: 54, build: 0.9, stance: 0.7, armL: [-0.4, 1.0, -0.6, 2.0], armR: [1.0, 0.2, 2.2, -0.4] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const coil = 'M136 100V74h8v26ZM132 100h16v-3h-16ZM133 70a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z';
  return svg(defsUR(), [
    rect('url(#sky)'), path('M-6 -6H206V124H-6Z', '#141e36'), stroke('M0 30H200', 2, '#24304a'), ...[20, 40, 60, 160, 180].map((x) => path(`M${x} 30v-6h6v6Z`, '#2a3a5a')).join(''),
    archWin(10, 40, 26, 40, '#2a4a7a'), pool('lamp', 180, 50, 40, '#ff9a4a', 0.5), path('M176 40h8l2 12h-12Z', '#ffcf7a'),
    ground(124, '#10162a'), path('M100 100h80v4h-80ZM104 104h4v20h-4ZM172 104h4v20h-4Z', '#3a2a24', `stroke="${SIL}" stroke-width=".6"`),
    g('filter="url(#rim)"', [fig(b), stroke(`M${r1(rx)} ${r1(ry)}l${r1(u * 2.2)} ${r1(-u * 0.6)}`, 1.4, SIL), path(coil, SIL), path('M160 100v-10h10v10ZM156 100v-6h4v6Z', SIL)]),
    stroke('M136 76h8M136 80h8M136 84h8M136 88h8M136 92h8M136 96h8', 0.8, '#c87a3a'),
    stroke(`M${r1(rx + u * 2.2 - 1)} ${r1(ry - u * 0.6 - 1)}l2 -1`, 1.6, '#e88a3a'),
    zap(bolt(rx + u * 2.2, ry - u * 0.6, 134, 70, 92011, 5, 4), 0.9), zap(bolt(140, 64, 150, 54, 92012, 3, 3), 0.6), pool('c', 140, 70, 16, ICE, 0.7),
    circ(hx + u * 0.35, hy - u * 0.1, u * 0.22, '#ffb24a'), circ(hx + u * 0.35, hy - u * 0.1, u * 0.4, '#ffb24a', 'opacity=".35"'),
    sparkles(R, 8, 110, 50, 160, 90, '#e8f8ff', 1.6), specks(R, 12, 150, 40, 200, 100, '#ffb050', 0.3, 0.9),
  ]);
}

/** UR sorcery 2: a mage on a seaside cliff at dusk with arms flung wide, a crackling ball of blue lightning in one hand and a roaring fireball in the other. */
export function sur2() {
  const R = rng(92002);
  const b = biped({ x: 100, ground: 118, h: 58, build: 0.95, stance: 0.9, robe: 0.6, armL: [1.1, -0.3, 2.1, -1.1], armR: [1.1, -0.3, 2.1, -1.1] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defsUR(), [
    rect('url(#sky)'), moon(40, 24, 6, '#d8ecff', 2), path(cloud(150, 30, 30) + cloud(60, 50, 24), '#2a3060', 'opacity=".7"'),
    path('M-6 100H206V146H-6Z', '#1a2a50'), stroke('M0 106h40M60 112h30M140 108h50', 0.8, '#ff9a5a', 'opacity=".5"'),
    path('M50 146V118Q80 112 120 116Q150 118 160 146Z', '#120e1c'),
    g('filter="url(#rim)"', [fig(b), path(cowl(b, 1), SIL)]),
    stormOrb(lx - 4, ly - 4, 5, 92020), fireball(rx + 4, ry - 4, 6), path(flames(R, 4, rx, rx + 8, ry - 8, 6, 12, 2, 4), 'url(#fire)'),
    path(`M${r1(lx)} ${r1(ly - 10)}Q100 ${r1(b.head[1] - u * 4)} ${r1(rx)} ${r1(ry - 12)}`, 'none', `stroke="${ICE}" stroke-width="1" stroke-dasharray="3 2" opacity=".6"`),
    sparkles(R, 10, 20, 10, 180, 90, '#e8f8ff', 1.8), specks(R, 14, 120, 40, 200, 110, '#ffb050', 0.3, 1),
  ]);
}

/** UR sorcery 3: a goggled tinkerer bracing on a hilltop, holding the line of a kite as a lightning bolt strikes it and crackles down the string into a glowing jar at her feet. */
export function sur3() {
  const R = rng(92003);
  const b = biped({ x: 56, ground: 122, h: 54, build: 0.9, stance: 1.2, armL: [-0.7, -0.6, -1.6, -1.2], armR: [0.4, -0.9, 1.4, -1.8] });
  const u = b.unit, [hx, hy] = b.head, [rx, ry] = b.hands.R;
  const kx = 150, ky = 40;
  const str = `M${r1(rx)} ${r1(ry)}Q${r1((rx + kx) / 2 - 6)} ${r1((ry + ky) / 2 + 14)} ${kx} ${ky + 10}`;
  return svg(defsUR(), [
    rect('url(#sky)'), path(cloud(40, 10, 50) + cloud(120, 4, 50) + cloud(190, 14, 40), '#1a2244'), path(cloud(80, 22, 24), '#2a3466'),
    ridge(R, 108, 3, 5, '#2a2a4a'), path('M-6 122Q60 110 120 120T206 126V146H-6Z', '#141428'),
    zap(bolt(kx + 6, -4, kx, ky - 2, 92031, 6, 6), 1.8), pool('strike', kx, ky, 26, ICE, 0.7),
    stroke(str, 0.6, '#e8f0ff'), path(str, 'none', `stroke="${ICE}" stroke-width="2" opacity=".45" filter="url(#glow)"`),
    g('filter="url(#rim)"', [fig(b), path(`M${kx} ${ky - 12}L${kx + 8} ${ky}L${kx} ${ky + 10}L${kx - 8} ${ky}Z`, SIL), stroke(`M${kx} ${ky + 10}q-4 8 2 12q-6 4 -2 10`, 0.8, SIL), path('M80 122v-10h8v10ZM79 112h10v-2h-10Z', SIL)]),
    path('M81 120v-7h6v7Z', ICE, 'opacity=".9"'), pool('jar', 84, 116, 10, ICE, 0.8), zap(bolt(rx, ry, 84, 112, 92032, 4, 3), 0.5),
    circ(hx + u * 0.35, hy - u * 0.1, u * 0.22, '#ffb24a'),
    sparkles(R, 10, 120, 20, 190, 70, '#e8f8ff', 1.8), specks(R, 10, 0, 90, 200, 130, '#ff9a5a', 0.3, 0.9),
  ]);
}

/** UR sorcery 4: a weather-witch atop a lone sea tower raising her staff into a spiraling storm cloud that hurls blue lightning and red fire down around her. */
export function sur4() {
  const R = rng(92004);
  const w = robed(100, 76, 34, { armL: [0.8, 0.4, 1.2, 1.4], armR: [0.4, -1.2, 0.3, -2.6] });
  const [rx, ry] = w.b.hands.R;
  return svg(defsUR(), [
    rect('url(#sky)'), path(cloud(100, 18, 70) + cloud(30, 22, 40) + cloud(170, 22, 40), '#1a2246'), vortex(100, 22, 50, ICE, 7, 1.4), vortex(100, 22, 30, '#ff8a4a', 5, 1),
    pool('eye', 100, 22, 20, '#ffb070', 0.6),
    zap(bolt(60, 26, 34, 112, 92041, 7, 6), 1.4), zap(bolt(150, 24, 176, 114, 92042, 7, 6), 1.4), zap(bolt(100, 26, rx, ry - 4, 92043, 4, 3), 1),
    path('M-6 108H206V146H-6Z', '#18305a'), stroke('M0 116h40M60 122h30M130 114h70', 0.8, '#8ad0ff', 'opacity=".4"'), path(cloud(34, 110, 10) + cloud(176, 112, 10), '#ffffff', 'opacity=".6"'),
    ...[[54, 50, 4], [150, 64, 3.6], [72, 84, 3], [132, 40, 3]].map(([x, y, r]) => meteor(x, y, r, (x - 100) * 0.2, 14)).join(''),
    g('filter="url(#rim)"', [path('M90 146L94 80h12l4 66Z', SIL), path('M88 80h24v-4H88ZM88 76h4v-3h-4ZM98 76h4v-3h-4ZM108 76h4v-3h-4Z', SIL), w.svg, stroke(`M${r1(rx)} ${r1(ry + 16)}V${r1(ry - 8)}`, 1.2, SIL)]),
    path('M98 96h4v6h-4Z', '#ffb24a'), pool('st', rx, ry - 8, 8, ICE, 0.9),
    sparkles(R, 8, 20, 20, 180, 100, '#e8f8ff', 1.8),
  ]);
}

/** UR sorcery 5: an alchemist's great glass flask exploding in a fountain of fire and blue arcs, one goggled inventor cheering with raised arms while his assistant ducks behind a bench. */
export function sur5() {
  const R = rng(92005);
  const a = biped({ x: 154, ground: 124, h: 52, build: 1.0, stance: 1.0, armL: [-0.8, -1.0, -0.6, -2.4], armR: [0.8, -1.0, 0.6, -2.4] });
  const d = biped({ x: 32, ground: 134, h: 54, build: 1.0, stance: 0.8, armL: [-0.6, -0.4, -0.9, -1.3], armR: [0.7, -0.5, 0.3, -1.5] });
  const shelves = 'M0 40h60v2H0ZM0 70h60v2H0ZM150 34h50v2h-50Z';
  const bottles = Array.from({ length: 10 }, (_, i) => { const x = 4 + (i % 5) * 11 + (i > 4 ? 150 - 4 : 0), y = i > 4 ? 34 : (i % 2 ? 40 : 70); return `M${x} ${y}v-6h5v6ZM${x + 1.5} ${y - 6}v-3h2v3Z`; }).join('');
  return svg(defsUR(), [
    rect('url(#sky)'), path('M-6 -6H206V124H-6Z', '#141c34'), path(shelves, '#3a2a24'), path(bottles, '#2a4a7a', 'opacity=".9"'),
    ground(124, '#0e1428'), path('M80 124l6 -20h28l6 20Z', '#3a2a24', `stroke="${SIL}" stroke-width=".8"`),
    pool('bl', 100, 70, 60, '#ff9a4a', 0.55), pool('bl2', 100, 80, 30, ICE, 0.5),
    path(flames(R, 12, 82, 118, 104, 20, 56, 5, 10), 'url(#fire)'), fireball(100, 62, 12),
    ...[0, 1, 2, 3, 4, 5].map((i) => { const an = -Math.PI * (0.1 + i * 0.16); return zap(bolt(100, 80, 100 + Math.cos(an) * 60, 80 + Math.sin(an) * 50, 92050 + i, 5, 5), 0.9); }).join(''),
    path(Array.from({ length: 10 }, () => { const x = between(R, 60, 140), y = between(R, 30, 100); return `M${r1(x)} ${r1(y)}l${r1(between(R, 2, 4))} ${r1(between(R, -3, 3))}l${r1(between(R, -1, 1))} 3Z`; }).join(''), '#c8ecff', 'opacity=".9"'),
    path('M90 104q-10 -4 -8 -14l3 2M110 104q10 -4 8 -14l-3 2', 'none', `stroke="#c8ecff" stroke-width="1.4"`),
    g('filter="url(#rim)"', [fig(a), `<clipPath id="bc"><rect x="0" y="0" width="200" height="106"/></clipPath><g clip-path="url(#bc)">${fig(d)}</g>`, path('M10 124v-18h46v18ZM8 106h50v-3H8Z', SIL)]),
    circ(a.head[0] - a.unit * 0.35, a.head[1] - a.unit * 0.1, a.unit * 0.22, '#ffb24a'), circ(a.head[0] + a.unit * 0.35, a.head[1] - a.unit * 0.1, a.unit * 0.22, '#ffb24a'),
    specks(R, 30, 40, 20, 170, 120, '#ffb050', 0.3, 1.2),
  ]);
}

/** UR sorcery 6: a storm-caller on a sea rock summoning a towering tornado of fire laced with lightning, small sailing ships tossed on the waves beside it. */
export function sur6() {
  const R = rng(92006);
  const m = robed(34, 122, 44, { armL: [-0.8, -0.8, -1.6, -1.8], armR: [0.9, -0.9, 1.8, -1.9] });
  const N = 12, side = (k) => Array.from({ length: N + 1 }, (_, i) => { const y = 14 + i * 8.2, w = 6 + (N - i) * 4.2, x = 124 + Math.sin(i * 0.8) * 6; return [x + k * w, y]; });
  const funnel = smooth([...side(-1), ...side(1).reverse()]);
  const bands = Array.from({ length: 10 }, (_, i) => { const y = 22 + i * 9, w = 6 + (N - (y - 14) / 8.2) * 4.2, x = 124 + Math.sin(((y - 14) / 8.2) * 0.8) * 6; return `M${r1(x - w)} ${r1(y)}Q${r1(x)} ${r1(y + 6)} ${r1(x + w)} ${r1(y - 3)}`; }).join('');
  const shipS = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z"/></g>`;
  return svg(defsUR(), [
    rect('url(#sky)'), path(cloud(124, 4, 60) + cloud(40, 10, 40) + cloud(190, 10, 30), '#1a1e40'),
    path('M-6 112H206V146H-6Z', '#173058'), stroke('M0 120h30M60 126h40M150 122h50', 0.8, ICE, 'opacity=".4"'),
    path(funnel, '#ff7a2a', 'opacity=".5" filter="url(#glow)"'), path(funnel, 'url(#fire)', 'opacity=".9"'), stroke(bands, 1.4, '#fff0b0', 'opacity=".7"'), stroke(bands, 3, '#a8180c', 'opacity=".25" transform="translate(0 3)"'),
    zap(bolt(110, 20, 132, 100, 92061, 6, 8), 1.2), zap(bolt(150, 30, 186, 100, 92062, 6, 6), 1), pool('base', 124, 112, 30, '#ffb070', 0.6),
    g('filter="url(#rim)"', [`<g fill="${SIL}">${shipS(76, 118, 0.5, -10)}${shipS(176, 120, 0.42, 14)}</g>`, path('M0 146V124Q20 116 50 120Q60 130 64 146Z', SIL), m.svg]),
    path(cloud(76, 122, 8) + cloud(176, 124, 8), '#e8f4ff', 'opacity=".5"'), path(cloud(100, 8, 30) + cloud(150, 6, 32) + cloud(124, 0, 30), '#1a1e40'),
    stroke(`M${r1(m.b.hands.R[0])} ${r1(m.b.hands.R[1])}Q90 40 110 60`, 1, ICE, 'stroke-dasharray="3 2" opacity=".6"'),
    pool('hr', m.b.hands.R[0], m.b.hands.R[1], 8, ICE, 0.9), pool('hl', m.b.hands.L[0], m.b.hands.L[1], 8, '#ffb070', 0.9),
    specks(R, 30, 80, 10, 190, 112, '#ffb050', 0.3, 1.2),
  ]);
}

/** UR sorcery 7: an archmage on a cliff raising his staff as a spellstorm splits the sky, lightning and burning meteors raining down on a distant city of towers. */
export function sur7() {
  const R = rng(92007);
  const m = biped({ x: 40, ground: 128, h: 72, build: 1.0, stance: 1.0, robe: 0.8, armL: [0.9, -0.6, 1.4, -1.6], armR: [0.8, -1.2, 0.8, -2.7] });
  const [rx, ry] = m.hands.R, u = m.unit;
  const city = 'M100 110V92h5v-8h4v8h6V80l4 -8 4 8v30ZM128 110V88h8v-6l4 -4 4 4v6h6v22ZM154 110V70l5 -8 5 8v40ZM168 110V94h10v-6h6v6h8v16Z';
  return svg(defsUR(), [
    rect('url(#sky)'), path(cloud(60, 6, 50) + cloud(150, 0, 60), '#1a1a3e'), pool('rift', 140, 18, 50, '#ff8a4a', 0.55), path('M90 14Q140 30 196 8', 'none', 'stroke="#fff0c8" stroke-width="2" filter="url(#glow)"'),
    zap(bolt(120, 18, 116, 104, 92071, 7, 7), 1.6), zap(bolt(176, 14, 186, 102, 92072, 7, 6), 1.2), zap(bolt(rx, ry - 8, 120, 18, 92073, 6, 6), 1.2),
    ...[[104, 56, 4, -10], [140, 72, 5, -8], [168, 44, 3.6, -8], [130, 34, 3, -6], [190, 70, 3, -6]].map(([x, y, r, dx]) => meteor(x, y, r, dx, 20)).join(''),
    ridge(R, 104, 2, 5, '#1e2a4e'), path(city, '#141a34'), path(flames(R, 8, 100, 192, 110, 6, 14, 3, 5), 'url(#fire)'), path('M118 90h2v3h-2ZM140 94h2v3h-2Z', '#ffb24a'),
    path(cloud(150, 108, 20), '#5a2a2a', 'opacity=".5" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path('M-6 146V122Q30 112 76 124L84 146Z', SIL), fig(m), path(cowl(m, 1), SIL), stroke(`M${r1(rx)} ${r1(ry + 34)}V${r1(ry - 8)}`, 1.6, SIL)]),
    pool('tip', rx, ry - 8, 12, ICE, 0.9), circ(rx, ry - 8, 2, '#fff'),
    sparkles(R, 10, 90, 10, 200, 100, '#e8f8ff', 2), specks(R, 30, 90, 20, 200, 110, '#ffb050', 0.3, 1.2),
  ]);
}

/** UR sorcery 8+: a colossal storm titan of thundercloud and fire striding out of the sea, lightning pouring from its hands onto tiny ships and a lighthouse, a burning core in its chest. */
export function sur8() {
  const R = rng(92008);
  const t = biped({ x: 104, ground: 180, h: 164, build: 1.25, stance: 1.0, armL: [1.0, 0.4, 1.6, 1.8], armR: [1.0, -0.6, 2.0, -0.4] });
  const u = t.unit, [hx, hy] = t.head, [lx, ly] = t.hands.L, [rx, ry] = t.hands.R;
  const shipS = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${SIL}"/><path d="M0 0V-24" stroke="${SIL}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1Z" fill="${SIL}"/></g>`;
  return svg(defsUR(), [
    rect('url(#sky)'), path(cloud(30, 10, 50) + cloud(180, 6, 50), '#121a3a'),
    g('filter="url(#rim)"', [fig(t), path(cloud(hx - u * 1.2, t.shoulderY, u * 1.6) + cloud(hx + u * 1.3, t.shoulderY, u * 1.6), SIL)]),
    pool('core', hx, t.shoulderY + u * 1.4, u * 1.6, '#ff8a2a', 0.9), circ(hx, t.shoulderY + u * 1.4, u * 0.5, '#fff0c0'),
    path(`M${r1(hx - u * 0.35)} ${r1(hy)}h${r1(u * 0.2)}v${r1(u * 0.1)}h${r1(-u * 0.2)}ZM${r1(hx + u * 0.15)} ${r1(hy)}h${r1(u * 0.2)}v${r1(u * 0.1)}h${r1(-u * 0.2)}Z`, '#e8f8ff'),
    zap(bolt(rx, ry, 186, 122, 92081, 6, 6), 1.6), zap(bolt(lx, ly, 30, 124, 92082, 6, 6), 1.4), zap(bolt(rx, ry, 160, 124, 92083, 5, 6), 1),
    pool('hit1', 186, 122, 14, ICE, 0.8), pool('hit2', 30, 124, 14, ICE, 0.8),
    path('M-6 120H206V146H-6Z', '#183260'), stroke('M0 126h40M70 132h50M150 128h50', 0.8, ICE, 'opacity=".4"'),
    path(cloud(70, 124, 14) + cloud(134, 124, 14), '#e8f4ff', 'opacity=".55"'),
    shipS(176, 122, 0.3), shipS(48, 124, 0.26), path('M14 122l2 -16h4l2 16ZM15 106h6v-3h-6Z', SIL), circ(18, 104, 2, '#ffe08a'), beam(18, 104, 0, 96, 1, 6, '#ffe08a', 0.4),
    specks(R, 30, 0, 20, 200, 118, '#ffb050', 0.3, 1.2), sparkles(R, 10, 0, 0, 200, 80, '#e8f8ff', 1.8),
  ]);
}
