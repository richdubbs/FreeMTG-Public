// Enchantments, part 6: white-black and white-blue lasting magic, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, specks, smooth, rimFilter, rng, between, r1, moon, sparkle, solid } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { blade, horns } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, bolt, zap, beam, dome, glyph, wave, rays, sparkles, troop, flame } from './spellkit.mjs';

const base = (stops, rims, extra = []) => [lin('sky', stops), ...rims, blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsWB = (stops, extra) => base(stops ?? [[0, '#14061e'], [0.5, '#4a2252'], [0.8, '#b0785a'], [1, '#ffe2a0']], [rimFilter('rim', '#fff0c0', 0, -1), rimFilter('rimV', '#d8a8ff', 0, -1)], extra);
const defsWU = (stops, extra) => base(stops ?? [[0, '#06143a'], [0.5, '#2a6aa8'], [0.8, '#d8b880'], [1, '#ffe8b0']], [rimFilter('rim', '#fff0c0', 0, -1), rimFilter('rimU', '#bfeaff', 0, -1)], extra);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const robed = (x, gy, h, arms, dir = 1) => { const b = biped({ x, ground: gy, h, build: 0.95, robe: 1, ...arms }); return { b, svg: fig(b) + path(cowl(b, dir), SIL) }; };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms, rob = 0) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, robe: rob, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const knight = (x, gy, h, arms) => { const b = biped({ x, ground: gy, h, build: 1.15, stance: 0.9, ...arms }); return { b, svg: fig(b) + path(helmOf(b), SIL) }; };
const dot = (x, y, r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
/** One knee down: a solid thigh forward to a raised knee and an upright shin to a planted foot; the back knee on the ground with its shin folded behind and the toes tucked. */
const kneel2 = (x, gy, h, dir, arms, o = {}) => {
  const u = h / 7.5, d = dir, b = biped({ x, ground: gy + u * 1.6, h, build: o.build ?? 1.0, stance: 0.4, ...arms, ...(o.head ? { head: o.head } : {}) });
  const hy = b.hipY, w = u * 0.66, id = `k2${x}${gy}`;
  const fk = [x + d * u * 1.55, hy - u * 0.05], fa = [x + d * u * 1.7, gy - u * 0.45];
  const bk = [x - d * u * 0.4, gy - u * 0.34], ba = [x - d * u * 1.7, gy - u * 0.5];
  const legs = dot(x, hy, w * 0.8)
    + taper([[x + d * u * 0.1, hy, w * 1.3], [fk[0], fk[1], w * 1.05]]) + dot(fk[0], fk[1], w * 0.52)
    + taper([[fk[0], fk[1], w * 0.95], [fa[0], fa[1], w * 0.72]])
    + smooth([[fa[0] - d * u * 0.4, gy - u * 0.65], [fa[0] + d * u * 0.25, gy - u * 0.6], [fa[0] + d * u * 0.95, gy - u * 0.15], [fa[0] + d * u * 0.9, gy, 0], [fa[0] - d * u * 0.45, gy, 0]])
    + taper([[x - d * u * 0.1, hy, w * 1.3], [bk[0], bk[1], w * 1.05]]) + dot(bk[0], bk[1], w * 0.52)
    + taper([[bk[0], bk[1], w * 0.95], [ba[0], ba[1], w * 0.7]])
    + taper([[ba[0], ba[1], w * 0.66], [ba[0] - d * u * 0.25, gy - u * 0.05, w * 0.5], [ba[0] + d * u * 0.15, gy, w * 0.4]]);
  return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(hy + u * 0.2 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${solid(legs, SIL)}` };
};
/** A bowed head shape for biped(): the head tipped forward and down. */
const bowed = (d = 1) => smooth([[0, -1.05], [0.62, -0.88], [0.82, -0.25], [0.7, 0.35], [0.38, 0.85], [0, 1.0], [-0.38, 0.85], [-0.7, 0.35], [-0.82, -0.25], [-0.62, -0.88]].map(([a, b]) => [a + d * 0.55, b + 0.45]));
/** A small faint wisp of a spirit: a curling smoke tail with a pale head. */
const wisp = (x, y, s, col = '#d8b8ff') => { const d = taper([[x, y, 0.8 * s], [x - 3 * s, y - 7 * s, 2.4 * s], [x + 2 * s, y - 14 * s, 3.6 * s], [x, y - 20 * s, 4.4 * s]]) + dot(x, y - 23 * s, 3.4 * s); return `<g opacity=".55" filter="url(#glow)">${solid(d, col)}</g><g opacity=".6">${solid(d, col)}</g>${circ(x - 1.1 * s, y - 23.5 * s, 0.6 * s, '#3a1a50')}${circ(x + 1.1 * s, y - 23.5 * s, 0.6 * s, '#3a1a50')}`; };
/** A glowing ring (halo), soft glow plus a bright core. */
const halo = (x, y, rx, ry, c = '#ffe890', w = 1.4) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="${c}" stroke-width="${r1(w * 3)}" opacity=".55" filter="url(#glow)"/><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="none" stroke="#fffbe8" stroke-width="${r1(w)}"/>`;
const flatGlyph = (x, y, r, k, c, n = 10) => `<g transform="translate(${x} ${y}) scale(1 ${k})">${glyph(0, 0, r, c, n)}</g>`;
const glowGlyph = (x, y, r, c, n = 8) => `<g filter="url(#glow)" opacity=".7">${glyph(x, y, r, c, n)}</g>${glyph(x, y, r, c, n)}`;
const candle = (x, y, h) => path(`M${x - 1.6} ${y}v${-h}h3.2v${h}Z`, '#e8dcc0') + pool(`cd${x}${y}`, x, y - h - 3, 10, '#ffc860', 0.7) + path(flame(x, y - h, 2.4, 6, 0.4), '#fff0a0');
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const sockets = (x, y, s, col) => `<g fill="${col}"><ellipse cx="${r1(x - 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/><ellipse cx="${r1(x + 2.4 * s)}" cy="${r1(y + 0.4 * s)}" rx="${r1(1.6 * s)}" ry="${r1(2 * s)}"/></g>`;
/** A wispy glowing spirit of the dead with dark eye holes. */
const spirit = (x, y, s, a = 0, col = '#d8b8ff') => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})" opacity=".8"><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" filter="url(#glow)"/><path d="M-5 16Q-8 4 -5 -6Q-3 -11 0 -11Q3 -11 5 -6Q8 4 5 16Q3 11 1 16Q-1 11 -3 16Q-4 12 -5 16Z" fill="${col}" opacity=".85"/><ellipse cx="-2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/><ellipse cx="2" cy="-5" rx="1.1" ry="1.6" fill="#1a0820"/></g>`;
/** A small flying spirit: a pale glowing body with two spread wings. */
const wingSpirit = (x, y, s, col = '#cfefff') => { const w = spreadWing(0, 0, 18, 9, -1, 5) + spreadWing(0, 0, 18, 9, 1, 5); return `<g transform="translate(${x} ${y}) scale(${s})"><g opacity=".5" filter="url(#glow)">${solid(w, col)}</g><g opacity=".8">${solid(w, col)}</g><path d="M-3 0Q-4 -6 0 -7Q4 -6 3 0Q2 10 0 16Q-2 10 -3 0Z" fill="#ffffff" opacity=".9"/><circle cx="0" cy="-9" r="2.6" fill="#ffffff"/></g>`; };
const gravestone = (x, gy, w, h) => `M${r1(x - w / 2)} ${gy}V${r1(gy - h + w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${r1(w)} 0V${gy}Z`;
const cross = (x, gy, h) => `M${r1(x - 1.2)} ${gy}V${r1(gy - h)}h2.4V${gy}ZM${r1(x - h * 0.32)} ${r1(gy - h * 0.72)}h${r1(h * 0.64)}v2.2h${r1(-h * 0.64)}Z`;
const ship = (x, y, s, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-22 0Q-18 9 0 9Q18 9 24 -2L26 -8L20 -2Z" fill="${SIL}"/><path d="M0 0V-30M-12 -2V-20" stroke="${SIL}" stroke-width="1.8"/><path d="M1 -28Q14 -20 16 -4H1ZM-11 -18Q-2 -12 -1 -3H-11Z" fill="${SIL}"/></g>`;
/** A tall faceted crystal tower: dark body with glowing crystal tip and windows. */
const crystalTower = (x, gy, w, h, tip = '#bfeaff') => {
  const body = `M${r1(x - w / 2)} ${gy}V${r1(gy - h)}L${r1(x)} ${r1(gy - h - w * 1.6)}L${r1(x + w / 2)} ${r1(gy - h)}V${gy}Z`;
  const cap = `M${r1(x - w / 2)} ${r1(gy - h)}L${r1(x)} ${r1(gy - h - w * 1.6)}L${r1(x + w / 2)} ${r1(gy - h)}L${r1(x)} ${r1(gy - h + w * 0.5)}Z`;
  return { body, cap: path(cap, tip, 'opacity=".9"') + stroke(`M${r1(x)} ${r1(gy - h - w * 1.6)}V${r1(gy - h + w * 0.5)}`, 0.5, '#ffffff', 'opacity=".8"') };
};

/* ------------------------------------------------------------------ white-black */

/** WB enchantment 1: a hooded mourner kneels on one knee at a gravestone to lay a golden tithe-coin before it, a candle burning gold beside her while a faint violet wisp of the dead curls up from the grave. */
export function ewb1() {
  const R = rng(96101);
  const k = kneel2(72, 122, 50, 1, { armR: [0.9, 0.9, 2.3, 1.5], armL: [0.3, 1.2, -0.4, 2.0] });
  const [hx, hy] = k.b.hands.R;
  return svg(defsWB([[0, '#160a24'], [0.5, '#3a1e48'], [0.85, '#9a6a5a'], [1, '#e8c090']]), [
    rect('url(#sky)'), moon(160, 26, 7, '#efe2ff', 2), specks(R, 24, 0, 0, 200, 70, '#e8d8ff', 0.3, 0.8, 0.7),
    ridge(R, 104, 4, 5, '#2a1836'), ground(122, '#1e1424'),
    pool('aur', 70, 92, 40, '#ffe0a0', 0.45), pool('vi', 136, 76, 36, '#b47aff', 0.5),
    wisp(136, 92, 1.0),
    g('filter="url(#rimV)"', [path(gravestone(136, 122, 22, 32), SIL), path(cross(178, 122, 18) + gravestone(26, 122, 12, 16), SIL)]),
    stroke('M130 106h12M136 100v14', 1.4, '#c89aff', 'opacity=".8"'),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, 1), SIL)]),
    circ(hx + 1, hy + 3, 2.6, '#ffd860'), circ(hx + 1, hy + 3, 6, '#ffd860', 'opacity=".35" filter="url(#glow)"'),
    candle(118, 122, 10),
    sparkles(R, 8, 40, 60, 110, 110, '#fff0c0', 1.5), sparkles(R, 6, 124, 50, 150, 100, '#e0c8ff', 1.3),
  ]);
}

/** WB enchantment 2: a great balance of judgment hangs in the air over a judge kneeling still with head bowed and hands clasped, its left pan lifted high with a glowing golden feather while the violet skull in its right pan drags it down. */
export function ewb2() {
  const R = rng(96102);
  const k = kneel2(50, 124, 52, 1, { armR: [0.6, 1.2, 0.9, 1.5], armL: [-0.6, 1.2, -2.9, 1.3] }, { head: bowed(1) });
  const cx = 124, cy = 34, tilt = 22, hw = 34;
  const a = (tilt * Math.PI) / 180, lx = cx - Math.cos(a) * hw, ly = cy - Math.sin(a) * hw, rx = cx + Math.cos(a) * hw, ry = cy + Math.sin(a) * hw;
  const pan = (x, y) => `M${r1(x)} ${r1(y)}L${r1(x - 11)} ${r1(y + 24)}M${r1(x)} ${r1(y)}L${r1(x + 11)} ${r1(y + 24)}`;
  const bowl = (x, y) => `M${r1(x - 13)} ${r1(y + 24)}Q${r1(x)} ${r1(y + 34)} ${r1(x + 13)} ${r1(y + 24)}Z`;
  return svg(defsWB([[0, '#1a0a26'], [0.5, '#5a2a5a'], [0.8, '#c08a60'], [1, '#ffe4a8']]), [
    rect('url(#sky)'), path('M6 124V40h12v84ZM182 124V40h12v84Z', '#4a2e48'), path('M2 40h20v-5H2ZM178 40h20v-5h-20Z', '#5a3a54'),
    pool('gl', lx, ly + 28, 32, '#ffe8a0', 0.75), pool('vl', rx, ry + 28, 34, '#b06aff', 0.75), ground(124, '#24162a'),
    beam(cx, -6, cx, cy, 2, 6, '#fff4d0', 0.4), pool('jd', 56, 100, 36, '#ffe8a0', 0.4),
    g('filter="url(#rim)"', [k.svg, path(cowl(k.b, 1), SIL)]),
    stroke(`M${cx} ${cy - 10}V${cy + 10}M${r1(lx)} ${r1(ly)}L${r1(rx)} ${r1(ry)}`, 2.6, '#3a2a30'), stroke(`M${r1(lx)} ${r1(ly)}L${r1(rx)} ${r1(ry)}M${cx} ${cy - 10}V${cy + 10}`, 0.7, '#ffe8a0'),
    circ(cx, cy - 12, 3, '#ffe8a0'), path(`M${cx - 6} ${cy + 14}h12l-6 -6Z`, '#ffe8a0'),
    stroke(pan(lx, ly) + pan(rx, ry), 0.6, '#f0e0c0'),
    path(bowl(lx, ly), '#ffd870', `stroke="#fff4d0" stroke-width=".6"`), path(bowl(rx, ry), '#6a3a8a', `stroke="#d8b0ff" stroke-width=".6"`),
    `<g transform="translate(${r1(lx)} ${r1(ly + 16)}) rotate(-30)"><path d="M0 8Q-4 0 0 -10Q4 0 0 8Z" fill="#fffbe8" filter="url(#glow)"/><path d="M0 8Q-4 0 0 -10Q4 0 0 8ZM0 10V-8" fill="#fff4d0" stroke="#e8c060" stroke-width=".4"/></g>`,
    `<g transform="translate(${r1(rx)} ${r1(ry + 17)})">${path(skullD(0, 0, 0.9), '#e8dcc8')}${sockets(0, 0, 0.9, '#8a2aff')}</g>`, circ(rx, ry + 18, 12, '#b06aff', 'opacity=".25" filter="url(#glow)"'),
    stroke(`M${r1(rx - 6)} ${r1(ry + 40)}v6M${r1(rx)} ${r1(ry + 42)}v7M${r1(rx + 6)} ${r1(ry + 40)}v6`, 0.8, '#d8b0ff', 'opacity=".6"'),
    sparkles(R, 10, lx - 20, ly, lx + 20, ly + 40, '#fff4c0', 1.6), specks(R, 16, rx - 20, ry + 10, rx + 20, ry + 50, '#d8b0ff', 0.4, 1, 0.8),
  ]);
}

/** WB enchantment 3: a robed priestess walks through a moonlit graveyard holding out a golden lantern, leading a line of violet spirits of the dead toward a glowing gate of light. */
export function ewb3() {
  const R = rng(96103);
  const p = robed(124, 122, 54, { armR: [1.0, 0.3, 2.0, 0.1], armL: [0.3, 1.2, 0.2, 2.2] }, 1);
  const [lx, ly] = p.b.hands.R;
  return svg(defsWB([[0, '#0c0618'], [0.55, '#33204e'], [1, '#6a4a6e']]), [
    rect('url(#sky)'), moon(40, 22, 8, '#efe2ff', 3), specks(R, 26, 0, 0, 200, 60, '#e8d8ff', 0.3, 0.8, 0.7),
    ridge(R, 102, 4, 5, '#24163a'), ground(122, '#1a1226'),
    pool('gate', 180, 92, 50, '#ffe8a0', 0.85), path('M166 122V86a14 14 0 0 1 28 0V122Z', '#fff4d0', 'opacity=".9"'), beam(180, 122, 180, -6, 10, 22, '#fff4d0', 0.25),
    g('filter="url(#rimV)"', [path(gravestone(20, 122, 12, 18) + cross(48, 122, 20) + gravestone(78, 122, 10, 14) + cross(100, 124, 14), SIL), path('M162 122V82h4v40ZM194 122V82h4v40ZM160 82h40v-4h-40Z', SIL)]),
    spirit(30, 88, 1.0, 6), spirit(60, 80, 1.15, 4), spirit(90, 86, 1.2, 0),
    stroke('M30 98Q60 106 90 98Q104 94 112 96', 0.8, '#d8b0ff', 'opacity=".5" stroke-dasharray="1.5 2"'),
    pool('lan', lx, ly + 6, 28, '#ffd870', 0.8),
    g('filter="url(#rim)"', [p.svg, stroke(`M${r1(lx)} ${r1(ly)}v4`, 0.8)]),
    path(`M${r1(lx - 3)} ${r1(ly + 4)}h6v7h-6ZM${r1(lx - 4)} ${r1(ly + 3)}h8l-4 -2Z`, '#ffe070', `stroke="${SIL}" stroke-width=".5"`), circ(lx, ly + 7.5, 1.6, '#fffbe8'),
    sparkles(R, 10, 150, 50, 200, 120, '#fff4c0', 1.8), sparkles(R, 6, 20, 60, 100, 110, '#e0c8ff', 1.4),
  ]);
}

/** WB enchantment 4: a crowned king sits on his red-and-gold throne bathed in gold light while his sharp shadow on the wall behind rises as a huge violet horned demon, a courtier cowering on one knee before him with arms over his face. */
export function ewb4() {
  const R = rng(96104);
  const kx = 112, gy = 118;
  const h = 60, u = h / 7.5;
  const b = biped({ x: kx, ground: gy + u * 1.1, h, build: 0.9, armL: [0.45, 1.3, 1.1, 2.4], armR: [0.45, 1.3, 1.1, 2.4] });
  const [hx, hy] = b.head, hp = b.hipY;
  const sh = biped({ x: 152, ground: gy, h: 84, build: 1.25, stance: 1.1, armL: [1.1, -0.7, 2.1, -1.8], armR: [0.9, -0.8, 1.5, -2.0] });
  const crown = `M${r1(hx - u * 0.55)} ${r1(hy - u * 0.35)}l${r1(-u * 0.12)} ${r1(-u * 0.9)}l${r1(u * 0.36)} ${r1(u * 0.45)}l${r1(u * 0.31)} ${r1(-u * 0.7)}l${r1(u * 0.31)} ${r1(u * 0.7)}l${r1(u * 0.36)} ${r1(-u * 0.45)}l${r1(-u * 0.12)} ${r1(u * 0.9)}Z`;
  const legs = [-1, 1].map((s) => { const kn = [kx + s * u * 0.8, hp + u * 0.75]; return taper([[kx + s * u * 0.42, hp, u * 0.8], [kn[0], kn[1], u * 0.72]]) + dot(kn[0], kn[1], u * 0.38) + taper([[kn[0], kn[1], u * 0.62], [kx + s * u * 0.9, gy - u * 0.35, u * 0.45]]) + smooth([[kx + s * u * 0.9 - u * 0.4, gy - u * 0.5], [kx + s * u * 0.9 + u * 0.4, gy - u * 0.5], [kx + s * u * 1.0 + s * u * 0.4, gy, 0], [kx + s * u * 0.9 - s * u * 0.55, gy, 0]]); }).join('');
  const tunic = `M${r1(kx - u * 0.8)} ${r1(b.waistY)}H${r1(kx + u * 0.8)}L${r1(kx + u * 1.15)} ${r1(hp + u * 0.55)}Q${r1(kx)} ${r1(hp + u * 0.8)} ${r1(kx - u * 1.15)} ${r1(hp + u * 0.55)}Z`;
  const cour = kneel2(50, gy, 40, 1, { armR: [1.0, -0.2, 0.5, -1.2], armL: [-0.6, -0.3, -1.0, -1.1] }, { head: bowed(1) });
  const throne = `M${kx - 20} ${gy}V${gy - 70}l6 -8 7 6 7 -10 7 10 7 -6 6 8V${gy}Z`;
  const seat = `M${kx - 24} ${r1(hp - u * 0.2)}h48v${r1(u * 0.7)}h-48ZM${kx - 24} ${r1(hp - u * 1.6)}h6v${r1(gy - hp + u * 1.6)}h-6ZM${kx + 18} ${r1(hp - u * 1.6)}h6v${r1(gy - hp + u * 1.6)}h-6Z`;
  return svg(defsWB([[0, '#12061c'], [0.6, '#3a1a44'], [1, '#6a3a4a']]), [
    rect('url(#sky)'), path('M-6 118V0h212v118Z', '#2a1630', 'opacity=".6"'),
    path('M16 26h10v60H16Z', '#8a2a3a'), path('M16 86l5 -6 5 6Z', '#8a2a3a'), path('M19 36h4v4h-4Z', '#ffd870'),
    pool('wl', 154, 60, 60, '#9a4aff', 0.35),
    `<g fill="#3a0e5e" opacity=".9">${sh.far}${sh.near}<path d="${horns(sh, 1.0)}"/></g>`,
    path([[-1, 1]].map(() => [-1, 1].map((s) => `M${r1(sh.hands[s < 0 ? 'L' : 'R'][0])} ${r1(sh.hands[s < 0 ? 'L' : 'R'][1])}l${s * 4} -5l${-s * 1} 5l${s * 5} -2l${-s * 3} 4Z`).join('')).join(''), '#3a0e5e'),
    circ(sh.head[0] - sh.unit * 0.3, sh.head[1], 1.6, '#f0c8ff'), circ(sh.head[0] + sh.unit * 0.3, sh.head[1], 1.6, '#f0c8ff'),
    ground(gy, '#2a1a28'), path(`M${kx - 40} ${gy}h80l6 8h-92Z`, '#3a2632'),
    pool('kg', kx, gy - 40, 46, '#ffe0a0', 0.65),
    path(throne, '#6a1a30', 'stroke="#ffd870" stroke-width="1.4"'), path(`M${kx - 15} ${gy - 8}V${gy - 64}h30V${gy - 8}Z`, '#8a2a40', 'stroke="#c89a50" stroke-width=".6"'),
    path(seat, '#5a1428', 'stroke="#ffd870" stroke-width=".8"'),
    g('filter="url(#rim)"', [`<clipPath id="kc"><rect x="0" y="0" width="200" height="${r1(hp + u * 0.3)}"/></clipPath><g clip-path="url(#kc)">${fig(b)}</g>`, solid(legs + tunic + crown, SIL), cour.svg]),
    path(crown, '#ffd860', 'opacity=".9"'), circ(hx, hy - u * 1.0, 1, '#fffbe8'),
    stroke(`M${r1(cour.b.head[0] - 9)} ${r1(cour.b.head[1] - 6)}l-3 -2M${r1(cour.b.head[0] - 10)} ${r1(cour.b.head[1])}h-4M${r1(cour.b.head[0] - 9)} ${r1(cour.b.head[1] + 6)}l-3 2`, 0.8, '#fff0c0', 'opacity=".8"'),
    sparkles(R, 10, 80, 40, 150, 110, '#fff0c0', 1.6), specks(R, 20, 30, 0, 190, 90, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** WB enchantment 5: a cathedral shown above its crypt, golden light streaming from its rose window while below ground a violet glow lights rows of skulls and a stone coffin, spirits rising through the earth toward the church. */
export function ewb5() {
  const R = rng(96105);
  const gy = 84;
  const cat = `M60 ${gy}V44h14V30l8 -18 8 18v14h20V30l8 -18 8 18v14h14V${gy}ZM44 ${gy}V58h16v${gy - 58}ZM140 ${gy}V58h16v${gy - 58}Z`;
  const skulls = [[30, 104], [44, 104], [58, 104], [142, 104], [156, 104], [170, 104], [37, 120], [51, 120], [149, 120], [163, 120]];
  return svg(defsWB([[0, '#1a1840'], [0.5, '#7a5a7a'], [1, '#ffd8a0']], [lin('crypt', [[0, '#3a1a50'], [1, '#14081e']])]), [
    rect('url(#sky)'), rays(100, 40, 10, 120, 28, '#fff4c8', 1, 0.3), pool('rose', 100, 44, 60, '#fff0b0', 0.7),
    path(cloud(20, 30, 26) + cloud(182, 26, 30), '#a07a8a', 'opacity=".6"'),
    path(`M-6 ${gy}H206V146H-6Z`, 'url(#crypt)'), pool('cv', 100, 116, 80, '#a85aff', 0.55),
    path(`M14 ${gy + 8}H186V140H14Z`, '#24123a'), path(`M14 ${gy + 8}Q100 ${gy + 4} 186 ${gy + 8}`, 'none', 'stroke="#8a5ab0" stroke-width="1"'),
    ...skulls.map(([x, y]) => path(`M${x - 6} ${y + 6}V${y - 4}a6 6 0 0 1 12 0V${y + 6}Z`, '#14081e') + path(skullD(x, y, 0.55), '#d8c8e0') + sockets(x, y, 0.55, '#5a1a8a')).join(''),
    g('filter="url(#rimV)"', [path('M76 140V122h48v18ZM72 122h56v-5H72Z', SIL)]), stroke('M100 119v-12M95 112h10', 1, '#c89aff'),
    spirit(84, 100, 0.8, -6, '#e0c8ff'), spirit(116, 96, 0.9, 6, '#e0c8ff'), stroke('M84 96Q86 88 90 82M116 92Q114 86 110 82', 0.8, '#e0c8ff', 'opacity=".5" stroke-dasharray="1 2"'),
    ground(gy, 'none'), path(`M-6 ${gy}H206V${gy + 6}H-6Z`, '#2a1a28'),
    g('filter="url(#rim)"', [path(cat, SIL)]),
    circ(100, 56, 7, '#ffe070'), glyph(100, 56, 6.5, '#fff4c8', 8), path('M80 70V60a3 3 0 0 1 6 0V70ZM114 70V60a3 3 0 0 1 6 0V70ZM96 84V72a4 4 0 0 1 8 0V84Z', '#ffd870'),
    sparkles(R, 12, 40, 10, 160, 80, '#fff8d8', 1.8), specks(R, 20, 20, 92, 180, 140, '#d8b0ff', 0.3, 0.9, 0.7),
  ]);
}

/** WB enchantment 6: a winged angel of judgment hovers over a dark plain with her sword raised high in one hand and the other hand stretched out in blessing over kneeling faithful bathed in gold, while a violet chasm opens at her right and drags the damned down. */
export function ewb6() {
  const R = rng(96106);
  const a = biped({ x: 104, ground: 98, h: 60, build: 0.95, robe: 1, armR: [1.1, -0.8, 1.7, -2.2], armL: [1.2, 0.3, 2.4, 0.7] });
  const u = a.unit, [hx, hy] = a.head, sy = a.shoulderY;
  const wings = spreadWing(hx - u * 0.5, sy + 3, 56, 26, -1, 7) + spreadWing(hx + u * 0.5, sy + 3, 56, 26, 1, 7);
  const [sx, syy] = a.hands.R;
  const faithful = [[14, 122, 15], [32, 124, 16], [50, 121, 14], [68, 125, 16]].map(([x, gy, h], i) => kneel2(x, gy, h, 1, i % 2 ? { armR: [0.4, 1.0, 1.0, 0.9], armL: [-0.4, 1.0, -1.6, 0.8] } : { armR: [0.6, 0.9, 1.0, 0.2], armL: [-0.3, 1.0, -1.7, 0.3] }, { head: bowed(1) }).svg);
  return svg(defsWB([[0, '#16082a'], [0.45, '#4a2a5e'], [0.8, '#c08a6a'], [1, '#ffe0a0']]), [
    rect('url(#sky)'), rays(hx, sy, 16, 130, 28, '#fff4c8', 1, 0.3), pool('an', hx, sy + 8, 56, '#fff0b0', 0.75),
    beam(42, 30, 42, 126, 8, 34, '#fff4d0', 0.35), pool('ch', 164, 124, 60, '#a050ff', 0.9),
    ridge(R, 110, 3, 6, '#4a3448'), ground(122, '#2a1a2a'),
    path('M130 146Q140 122 164 120Q190 122 200 146Z', '#2a0a3e'), path('M138 146Q148 128 164 126Q182 128 192 146Z', '#7a2acc', 'opacity=".8"'),
    ...[[150, 118, -20], [166, 112, 10], [180, 120, 30]].map(([x, y, r]) => stroke(`M${x} ${y}q${r1(r * 0.3)} 10 ${r1(-r * 0.2)} 20`, 2.2, '#b880ff', 'opacity=".6" filter="url(#glow)"')).join(''),
    g('opacity=".55" filter="url(#glow)"', [solid(wings, '#ffe8a0')]), g('opacity=".85"', [solid(wings, '#fff2cc')]),
    g('filter="url(#rim)"', [fig(a), path(`M${r1(hx - u * 0.6)} ${r1(hy + u * 0.8)}Q${r1(hx - u * 0.9)} ${r1(hy - u * 0.9)} ${r1(hx)} ${r1(hy - u)}Q${r1(hx + u * 0.9)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.6)} ${r1(hy + u * 0.8)}Z`, SIL),
      path(blade(sx, syy - 3, -90, u * 2.7, u * 0.42), SIL), stroke(`M${r1(sx - 4)} ${r1(syy - 3)}h8M${r1(sx)} ${r1(syy - 3)}v6`, 1.6), ...faithful]),
    halo(hx, hy - u * 1.3, u * 1.1, u * 0.34),
    g('filter="url(#rimV)"', [[[146, 122, -30], [168, 118, 20], [186, 124, 40]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})">${fig(biped({ x: 0, ground: 0, h: 14, armL: [0.8, -1.0, 1.0, -2.2], armR: [0.8, -1.0, 1.2, -2.2] }))}</g>`).join('')]),
    path(`M128 146Q136 120 164 116Q194 120 204 146Z`, 'none', 'stroke="#c88aff" stroke-width="1.2" opacity=".8"'),
    zap(`M${r1(sx)} ${r1(syy - 3 - u * 2.7)}V-4`, 1, '#ffe8a0', '#fffbe8'),
    sparkles(R, 14, 10, 10, 120, 110, '#fff8d8', 2), specks(R, 24, 130, 70, 200, 130, '#d8b0ff', 0.3, 1, 0.8),
  ]);
}

/** WB enchantment 7: a colossal sigil fills the sky over a cathedral city, half a blazing golden sun and half a violet skull-moon, as spirits of the dead stream up from every graveyard and a tiny priest raises his arms on a hill. */
export function ewb7() {
  const R = rng(96107);
  const p = robed(28, 114, 26, { armL: [0.7, -1.0, 0.8, -2.3], armR: [0.7, -1.0, 0.8, -2.3] }, 1);
  const cx = 112, cy = 40, r = 30;
  const city = 'M50 146V112h6v-8h4v8h8v-14l5 -12 5 12v14h10v-6h6v6h6V96l6 -20 6 20v20h8v-8h8v8h8v-16l5 -10 5 10v16h8v-6h8v6h12v-10h6v10h12v30Z';
  return svg(defsWB([[0, '#0e0620'], [0.5, '#4a2a5a'], [0.8, '#b07a60'], [1, '#f8d8a0']], [`<clipPath id="lh"><rect x="-10" y="-10" width="${cx + 10}" height="160"/></clipPath><clipPath id="rh"><rect x="${cx}" y="-10" width="120" height="160"/></clipPath>`]),
    [
      rect('url(#sky)'), `<g clip-path="url(#rh)">${rect('#2a0a40', 0.55)}</g>`,
      `<g clip-path="url(#lh)">${rays(cx, cy, r + 4, 150, 30, '#fff0b8', 1.4, 0.45)}${pool('sun', cx, cy, 90, '#ffe8a0', 0.75)}${circ(cx, cy, r, '#ffe070')}${circ(cx, cy, r * 0.78, '#fff4c8')}</g>`,
      `<g clip-path="url(#rh)">${rays(cx, cy, r + 4, 150, 30, '#c890ff', 1.2, 0.35)}${pool('mn', cx, cy, 90, '#a050ff', 0.7)}${circ(cx, cy, r, '#6a2aa0')}${circ(cx, cy, r * 0.78, '#3a1060')}${path(skullD(cx + 12, cy - 4, 1.7), '#d8c0f0')}${sockets(cx + 12, cy - 4, 1.7, '#3a1060')}</g>`,
      glowGlyph(cx, cy, r + 10, '#fff4e0', 16), stroke(`M${cx} ${cy - r - 12}V${cy + r + 12}`, 1.2, '#ffffff', 'opacity=".8"'),
      ridge(R, 104, 4, 5, '#5a3a5a'),
      ...[[60, 110], [92, 112], [140, 108], [176, 112]].map(([x, y], i) => beam(x, y, cx + (x - cx) * 0.3, cy + r, 2, 6, i < 2 ? '#fff4d0' : '#c890ff', 0.3)),
      ...[[66, 92, 0.6], [84, 78, 0.55], [100, 96, 0.5], [134, 88, 0.6], [152, 74, 0.55], [170, 94, 0.6], [120, 70, 0.45]].map(([x, y, s], i) => spirit(x, y, s, i % 2 ? 8 : -8, '#e8d0ff')),
      g('filter="url(#rim)"', [path(city, SIL), path('M-6 146V118Q20 106 46 114L52 146Z', SIL), p.svg]),
      path('M76 104h2v3h-2ZM102 90h3v4h-3ZM136 112h2v3h-2ZM160 110h2v3h-2Z', '#ffd870'),
      sparkles(R, 14, 20, 0, 110, 90, '#fff8d8', 2), specks(R, 30, 112, 0, 200, 100, '#e0c8ff', 0.3, 1, 0.8),
    ]);
}

/* ------------------------------------------------------------------ white-blue */

/** WU enchantment 2: a robed magistrate under a golden law-sigil points at a kneeling thief, binding him in floating rings of blue runes. */
export function ewu2() {
  const R = rng(96202);
  const m = robed(64, 122, 60, { armR: [1.3, -0.1, 2.6, -0.5], armL: [0.3, 1.2, 0.2, 2.3] }, 1);
  const t = kneelR(146, 122, 44, -1, { armL: [0.3, 1.0, -0.1, 2.0], armR: [0.3, 1.0, -0.1, 2.0] }, 0);
  const u = m.b.unit, [hx, hy] = m.b.head, [px, py] = m.b.hands.R, tu = t.b.unit, [tx, ty] = t.b.head;
  return svg(defsWU([[0, '#0a1a44'], [0.6, '#3a6aa0'], [1, '#e0c890']]), [
    rect('url(#sky)'), ...[20, 100, 180].map((x) => path(`M${x - 12} 100V30a12 12 0 0 1 24 0V100Z`, '#9ad0f0', 'opacity=".45"')).join(''),
    path(wave(-6, 210, 100, 4, '#2a5a8a').match(/d="([^"]+)"/)[1], '#2a5a8a', 'opacity=".6"'),
    path('M-6 100H206V30H-6Z', 'none'), path('M-6 22H206V0H-6ZM0 122V20h8v102ZM192 122V20h8v102Z', '#1a2a48'),
    ground(122, '#16243c'), pool('law', hx, hy - u * 2.2, 30, '#ffe8a0', 0.8), pool('bd', tx, ty + tu * 2.5, 30, '#6ac8ff', 0.6),
    glowGlyph(hx, hy - u * 2.4, 8, '#ffe890', 6),
    g('filter="url(#rim)"', [m.svg]),
    g('filter="url(#rimU)"', [t.svg, path(cowl(t.b, -1), SIL)]),
    ...[0.9, 2.6].map((k) => `<ellipse cx="${r1(tx)}" cy="${r1(ty + tu * k)}" rx="${r1(tu * 1.9)}" ry="${r1(tu * 0.5)}" fill="none" stroke="#bfeaff" stroke-width="1.2"/><ellipse cx="${r1(tx)}" cy="${r1(ty + tu * k)}" rx="${r1(tu * 1.9)}" ry="${r1(tu * 0.5)}" fill="none" stroke="#6ac8ff" stroke-width="3" opacity=".4" filter="url(#glow)"/>`).join(''),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return path(sparkle(tx + Math.cos(a) * tu * 1.9, ty + tu * (i % 2 ? 0.9 : 2.6) + Math.sin(a) * tu * 0.5, 1.4), '#e8f8ff'); }),
    zap(`M${r1(px + 2)} ${r1(py)}Q${r1((px + tx) / 2)} ${r1(py - 10)} ${r1(tx - tu * 1.6)} ${r1(ty + tu * 0.8)}`, 0.9, '#8ad8ff', '#f4fbff'),
    sparkles(R, 10, 20, 20, 180, 100, '#fff4d0', 1.5),
  ]);
}

/** WU enchantment 3: a robed mage on a sea rock lifts a golden lantern at sunset as three winged spirits of pale blue light circle down to it out of the sky. */
export function ewu3() {
  const R = rng(96203);
  const m = robed(76, 108, 50, { armR: [0.7, -1.0, 1.0, -2.4], armL: [0.3, 1.2, 0.3, 2.2] }, 1);
  const [lx, ly] = m.b.hands.R;
  return svg(defsWU([[0, '#0a1e4a'], [0.5, '#3a78b0'], [0.82, '#f0c080'], [1, '#ffe0a0']]), [
    rect('url(#sky)'), pool('sun', 150, 100, 60, '#ffe0a0', 0.7), circ(150, 102, 12, '#fff0c0'),
    ground(102, '#1e4a78'), stroke('M100 108h60M120 114h70M10 120h40M130 124h50M60 132h60', 0.8, '#ffe0a0', 'opacity=".55"'),
    path('M140 106h20M146 110h8', 'none', 'stroke="#fff4d0" stroke-width="1.2"'),
    stroke(`M${r1(lx)} ${r1(ly - 6)}Q120 40 150 26M${r1(lx)} ${r1(ly - 6)}Q60 30 40 22M${r1(lx)} ${r1(ly - 6)}Q130 70 170 60`, 0.7, '#cfefff', 'opacity=".5" stroke-dasharray="1.5 2.5"'),
    wingSpirit(150, 24, 1.1), wingSpirit(38, 22, 0.9), wingSpirit(170, 58, 0.8),
    pool('lan', lx, ly - 4, 24, '#ffd870', 0.85),
    g('filter="url(#rim)"', [path('M30 146V116Q40 104 60 106Q80 102 98 108Q112 116 114 146Z', SIL), m.svg, stroke(`M${r1(lx)} ${r1(ly)}v-3`, 0.8)]),
    path(`M${r1(lx - 3)} ${r1(ly - 10)}h6v7h-6ZM${r1(lx - 4)} ${r1(ly - 10)}h8l-4 -3Z`, '#ffe070', `stroke="${SIL}" stroke-width=".5"`), circ(lx, ly - 6.5, 1.6, '#fffbe8'),
    sparkles(R, 12, 20, 10, 190, 80, '#e8f8ff', 1.6),
  ]);
}

/** WU enchantment 4: a sailing ship rides calm water inside a golden ward-bubble while a blue storm and towering waves crash harmlessly against it on every side. */
export function ewu4() {
  const R = rng(96204);
  return svg(defsWU([[0, '#030a22'], [0.55, '#12325e'], [1, '#2a5a8a']]), [
    rect('url(#sky)'), path(cloud(20, 18, 40) + cloud(100, 6, 40) + cloud(184, 18, 44), '#0e1a34'),
    zap(bolt(16, 10, 30, 80, 3), 1.1, '#8ad8ff', '#f4fbff'), zap(bolt(182, 12, 168, 76, 5), 1.1, '#8ad8ff', '#f4fbff'),
    ground(108, '#0e3a64'),
    wave(-14, 50, 112, 44, '#2a7ab8'), path('M-14 112Q10 80 40 72', 'none', 'stroke="#e8f8ff" stroke-width="1.2"'),
    `<g transform="translate(200 0) scale(-1 1)">${wave(-14, 50, 112, 40, '#2a7ab8')}${path('M-14 112Q10 82 40 76', 'none', 'stroke="#e8f8ff" stroke-width="1.2"')}</g>`,
    specks(R, 30, 0, 60, 50, 110, '#e8f8ff', 0.5, 1.2, 0.8), specks(R, 30, 150, 60, 200, 110, '#e8f8ff', 0.5, 1.2, 0.8),
    pool('w', 100, 96, 56, '#ffe8a0', 0.7), path('M50 108A50 54 0 0 1 150 108Z', '#3a6a8a', 'opacity=".5"'),
    stroke('M60 110h80M70 114h60', 0.8, '#ffe8a0', 'opacity=".7"'),
    g('filter="url(#rim)"', [ship(100, 104, 1.3)]),
    dome(100, 112, 52, 60, '#ffe8a0'), halo(100, 112, 52, 6, '#ffe070', 1),
    glowGlyph(100, 44, 7, '#fff4c8', 6),
    path('M-6 146V118Q30 110 60 116Q100 124 140 116Q170 110 206 118V146Z', '#0a2a4a'), stroke('M10 124h40M140 126h40M70 132h60', 0.8, '#6ac8ff', 'opacity=".5"'),
    sparkles(R, 10, 60, 50, 140, 110, '#fff4d0', 1.6),
  ]);
}

/** WU enchantment 5: a cluster of crystal towers stands on a sea cliff, golden beams leaping between their blue-lit spires into a ring of warding runes, a robed mage raising her staff on the bridge below. */
export function ewu5() {
  const R = rng(96205);
  const m = robed(30, 104, 30, { armR: [0.6, -1.0, 0.7, -2.2], armL: [0.3, 1.1, 0.4, 2.0] }, 1);
  const T = [[100, 96, 14, 54], [76, 96, 10, 34], [124, 96, 10, 40], [146, 96, 8, 24], [58, 96, 8, 20]].map(([x, gy, w, h]) => ({ x, top: gy - h - w * 1.6, ...crystalTower(x, gy, w, h) }));
  const [sx, sy] = m.b.hands.R;
  return svg(defsWU([[0, '#08184a'], [0.55, '#3a7ab8'], [0.85, '#e8c890'], [1, '#ffe8b0']]), [
    rect('url(#sky)'), pool('ring', 100, 20, 70, '#ffe8a0', 0.6),
    flatGlyph(100, 20, 64, 0.32, '#fff4c8', 14), `<g filter="url(#glow)" opacity=".6">${flatGlyph(100, 20, 64, 0.32, '#ffe890', 14)}</g>`,
    ...T.map((t) => beam(t.x, t.top + 2, 100 + (t.x - 100) * 0.9, 24, 1, 2.6, '#fff4c8', 0.55)),
    ground(112, '#1e4a7a'), stroke('M0 118h40M150 120h50M20 128h60M120 134h60', 0.8, '#bfeaff', 'opacity=".5"'),
    ...T.map((t) => pool(`t${t.x}`, t.x, t.top + 8, 18, '#8ad8ff', 0.8)),
    g('filter="url(#rimU)"', [path('M-6 146V108Q8 104 20 104H44L50 98H160Q172 100 178 112Q188 126 186 146Z', SIL), path(T.map((t) => t.body).join(''), SIL)]),
    ...T.map((t) => t.cap),
    path('M98 70h4v6h-4ZM98 84h4v6h-4ZM74 76h3v5h-3ZM123 74h3v5h-3Z', '#bfeaff'),
    g('filter="url(#rim)"', [m.svg, stroke(`M${r1(sx)} ${r1(sy + 22)}V${r1(sy - 6)}`, 1.4)]),
    circ(sx, sy - 7, 2.2, '#ffe890'), pool('st', sx, sy - 7, 10, '#ffe890', 0.8),
    sparkles(R, 14, 20, 0, 190, 90, '#fff8d8', 1.8),
  ]);
}

/** WU enchantment 6: a winged angel hovers above a still sea holding a blue orb aloft in one raised hand and stretching the other down over the water, as vast rings of blue runes spread across the sea and a whole fleet of ships sits frozen in place. */
export function ewu6() {
  const R = rng(96206);
  const a = biped({ x: 96, ground: 86, h: 58, build: 0.95, robe: 1, armR: [1.0, -0.9, 1.5, -2.3], armL: [1.1, 0.7, 2.1, 1.5] });
  const u = a.unit, [hx, hy] = a.head, sy = a.shoulderY, [ox, oy] = a.hands.R;
  const wings = spreadWing(hx - u * 0.5, sy + 3, 56, 26, -1, 7) + spreadWing(hx + u * 0.5, sy + 3, 56, 26, 1, 7);
  return svg(defsWU([[0, '#0a1e50'], [0.5, '#4a8ac8'], [0.8, '#f0d098'], [1, '#ffe8b8']]), [
    rect('url(#sky)'), rays(hx, sy, 16, 140, 28, '#fff4c8', 1, 0.3), pool('an', hx, sy + 6, 60, '#fff0b0', 0.7),
    ridge(R, 100, 3, 5, '#6a8ab0'),
    ground(102, '#2a6aa0'),
    flatGlyph(100, 116, 96, 0.16, '#bfeaff', 16), flatGlyph(100, 116, 64, 0.16, '#e8f8ff', 12), flatGlyph(100, 116, 34, 0.16, '#ffffff', 8),
    `<g filter="url(#glow)" opacity=".5">${flatGlyph(100, 116, 96, 0.16, '#6ac8ff', 16)}</g>`,
    g('opacity=".55" filter="url(#glow)"', [solid(wings, '#ffe8a0')]), g('opacity=".85"', [solid(wings, '#f4f0dc')]),
    g('filter="url(#rim)"', [fig(a), path(`M${r1(hx - u * 0.6)} ${r1(hy + u * 0.8)}Q${r1(hx - u * 0.9)} ${r1(hy - u * 0.9)} ${r1(hx)} ${r1(hy - u)}Q${r1(hx + u * 0.9)} ${r1(hy - u * 0.9)} ${r1(hx + u * 0.6)} ${r1(hy + u * 0.8)}Z`, SIL)]),
    halo(hx, hy - u * 1.3, u * 1.1, u * 0.34),
    pool('orb', ox, oy - 6.5, 26, '#6ac8ff', 0.95), circ(ox, oy - 6.5, 5.5, '#8ad8ff', 'stroke="#e8f8ff" stroke-width=".8"'), circ(ox - 1.7, oy - 8.2, 1.8, '#ffffff'),
    stroke(`M${r1(a.hands.L[0])} ${r1(a.hands.L[1] + 3)}Q${r1(a.hands.L[0] - 6)} 100 ${r1(a.hands.L[0] - 2)} 112`, 0.8, '#bfeaff', 'opacity=".7" stroke-dasharray="1.5 2"'),
    g('filter="url(#rimU)"', [ship(22, 112, 0.5), ship(56, 106, 0.4), ship(150, 108, 0.45), ship(182, 116, 0.55), ship(120, 132, 0.5)]),
    sparkles(R, 14, 10, 10, 190, 100, '#fff8d8', 1.8), specks(R, 30, 0, 100, 200, 140, '#e8f8ff', 0.3, 1, 0.8),
  ]);
}

/** WU enchantment 8: a colossal crystal spire pierces the heavens from the sea, great golden rings of law-runes orbiting it while the storm, the waves and flocks of winged spirits all hang still around it above a tiny shore city. */
export function ewu8() {
  const R = rng(96208);
  const spire = 'M88 118L94 40L100 -6L106 40L112 118Z';
  const facet = 'M100 -6L106 40L100 118L94 40Z';
  const city = 'M-6 146V124h6v-6h6v6h8v-10l4 -8 4 8v10h8v-4h6v4h10v22ZM150 146V126h8v-6h6v6h8v-12l4 -6 4 6v12h8v-4h6v4h12v20Z';
  return svg(defsWU([[0, '#040c2e'], [0.45, '#1e4a8a'], [0.8, '#c8a878'], [1, '#ffe0a8']], [lin('cry', [[0, '#f4fbff'], [0.5, '#8ad8ff'], [1, '#1e5a9e']], 1, 0)]), [
    rect('url(#sky)'), path(cloud(20, 24, 40) + cloud(180, 20, 44), '#16305a', 'opacity=".9"'),
    zap(bolt(24, 30, 40, 80, 7), 0.9, '#8ad8ff', '#f4fbff'),
    pool('sp', 100, 50, 100, '#8ad8ff', 0.6), rays(100, 40, 12, 160, 36, '#fff4c8', 1.2, 0.35),
    ridge(R, 112, 3, 6, '#3a5a80'), ground(118, '#1a4a7a'),
    `<g transform="translate(0 0)">${wave(-10, 60, 122, 18, '#3a8ac8')}</g>`, `<g transform="translate(200 0) scale(-1 1)">${wave(-10, 60, 122, 16, '#3a8ac8')}</g>`,
    path(spire, 'url(#cry)'), path(facet, '#ffffff', 'opacity=".35"'), path(spire, 'none', 'stroke="#e8f8ff" stroke-width=".8"'),
    ...[[30, 0.22, 40, '#fff4c8'], [56, 0.22, 64, '#ffe890'], [84, 0.24, 88, '#fff0c0']].map(([y, k, r, c], i) => `<g filter="url(#glow)" opacity=".55">${flatGlyph(100, y, r, k, '#ffd860', 12 + i * 4)}</g>` + flatGlyph(100, y, r, k, c, 12 + i * 4)),
    ...[[30, 40], [56, 30], [150, 34], [172, 60], [40, 70], [160, 80]].map(([x, y], i) => wingSpirit(x, y, 0.55 + (i % 3) * 0.1)),
    g('filter="url(#rim)"', [path(city, SIL), path('M80 124Q100 116 120 124L116 130H84Z', SIL), troop(R, 10, 40, 124, 5, SIL)]),
    path('M4 120h2v2h-2ZM22 116h2v2h-2ZM162 122h2v2h-2ZM180 116h2v2h-2Z', '#ffd890'),
    sparkles(R, 20, 0, 0, 200, 110, '#ffffff', 2), specks(R, 30, 0, 0, 200, 120, '#e8f8ff', 0.3, 1, 0.8),
  ]);
}
