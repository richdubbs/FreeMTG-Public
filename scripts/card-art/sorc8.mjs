// Sorceries, part 8: three-color white-black-green, white-black-red, white-red-green, white-blue-black, white-blue-green, white-blue-red, and five-color, one scene per cost.
import { svg, lin, blur, rect, path, g, circ, ridge, pine, oak, fern, specks, smooth, rimFilter, rng, between, r1, eye, moon, solid, sparkle } from './kit.mjs';
import { biped, taper, HEADS } from './anatomy.mjs';
import { cloud, spreadWing } from './pairs1.mjs';
import { fireGrad, flames, blade, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, bolt, zap, beam, glyph, vortex, tendrils, rays, sparkles, troop } from './spellkit.mjs';
import { horseRider } from './horse.mjs';

const base = (stops, rimC, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rimC, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const defsWBG = (x = []) => base([[0, '#140a24'], [0.45, '#3a2a5a'], [0.75, '#4a6a3a'], [1, '#e8c870']], '#fff0c0', x);
const defsWBR = (x = []) => base([[0, '#12061e'], [0.45, '#4a1440'], [0.78, '#b0401e'], [1, '#f4d080']], '#ffe8c0', x);
const defsWRG = (x = []) => base([[0, '#5a1e0a'], [0.45, '#c0581e'], [0.75, '#f0a848'], [1, '#f8e8b0']], '#fff4c8', x);
const defsWUB = (x = []) => base([[0, '#06081a'], [0.45, '#2a2458'], [0.75, '#6a88c0'], [1, '#f0e4c0']], '#eef4ff', [lin('sea', [[0, '#3a5a9a'], [1, '#08102a']]), ...x]);
const defsWUG = (x = []) => base([[0, '#0a3050'], [0.45, '#3a8aa8'], [0.78, '#a8d8b8'], [1, '#f8f0c0']], '#f4fff0', [lin('sea', [[0, '#3a9ab0'], [1, '#062a3a']]), ...x]);
const defsWUR = (x = []) => base([[0, '#081840'], [0.45, '#3a5aa8'], [0.78, '#e0803a'], [1, '#f8e0a0']], '#fff4e0', [lin('sea', [[0, '#3a6aa8'], [1, '#081a3a']]), ...x]);
const defs5 = (x = []) => base([[0, '#0a0618'], [0.4, '#3a1a5a'], [0.7, '#2a5a8a'], [1, '#e8a050']], '#ffffff', [lin('sea', [[0, '#2a4a7a'], [1, '#080c1e']]), ...x]);
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const C5 = ['#fff2b0', '#5ab0ff', '#b060ff', '#ff5a1e', '#4ad04a'];

const cowl = (b, dir = 1) => { const u = b.unit, [hx, hy] = b.head, d = dir; return smooth([[hx - d * u * 0.4, hy + u * 0.7], [hx - d * u * 0.85, hy - u * 0.05], [hx - d * u * 0.4, hy - u * 0.95], [hx + d * u * 0.45, hy - u * 0.7], [hx + d * u * 0.78, hy + u * 0.05], [hx + d * u * 0.35, hy + u * 0.6]]); };
const crownOf = (b, k = 1) => { const u = b.unit * k, [hx, hy] = b.head; return `M${r1(hx - u * 0.6)} ${r1(hy - u * 0.45)}l0 ${r1(-u * 0.75)}l${r1(u * 0.3)} ${r1(u * 0.4)}l${r1(u * 0.3)} ${r1(-u * 0.6)}l${r1(u * 0.3)} ${r1(u * 0.6)}l${r1(u * 0.3)} ${r1(-u * 0.4)}v${r1(u * 0.75)}Z`; };
const kneelLegs = (b, dir = -1, gy = b.ground) => { const u = b.unit, x = b.head[0], hy = b.hipY + u * 0.1, kx = x + dir * u * 1.8, w = u * 0.55; return taper([[x + dir * u * 0.2, hy, w * 1.25], [kx, hy - u * 0.1, w], [kx + dir * u * 0.1, gy - u * 0.3, w * 0.8]]) + `M${r1(kx - u * 0.3)} ${r1(gy - u * 0.5)}h${r1(u * 0.6)}l${r1(dir * u * 0.5)} ${r1(u * 0.5)}h${r1(-dir * u * 1.3)}Z` + taper([[x - dir * u * 0.2, hy, w * 1.25], [x - dir * u * 0.5, gy - u * 0.35, w], [x - dir * u * 2.3, gy - u * 0.25, w * 0.7]]); };
const kneelR = (x, gy, h, dir, arms) => { const b = biped({ x, ground: gy + h * 0.147, h, build: 1.05, stance: 0.4, ...arms }); const id = `kr${x}${gy}`; return { b, svg: `<clipPath id="${id}"><rect x="-10" y="-10" width="220" height="${r1(b.hipY + b.unit * 0.3 + 10)}"/></clipPath><g clip-path="url(#${id})">${fig(b)}</g>${path(kneelLegs(b, dir, gy), SIL)}` }; };
const skullD = (x, y, s) => `M${r1(x - 6 * s)} ${r1(y)}a${r1(6 * s)} ${r1(6 * s)} 0 1 1 ${r1(12 * s)} 0v${r1(3 * s)}l${r1(-2 * s)} ${r1(2 * s)}h${r1(-8 * s)}l${r1(-2 * s)} ${r1(-2 * s)}Z`;
const house = (x, y, s = 1) => `M${r1(x)} ${r1(y)}v${r1(-5 * s)}l${r1(3.5 * s)} ${r1(-3.5 * s)}l${r1(3.5 * s)} ${r1(3.5 * s)}v${r1(5 * s)}Z`;
const tower = (x, y, w, h) => `M${r1(x - w / 2)} ${r1(y)}V${r1(y - h)}h${r1(w * 0.2)}v-2h${r1(w * 0.2)}v2h${r1(w * 0.2)}v-2h${r1(w * 0.2)}v2h${r1(w * 0.2)}V${r1(y)}Z`;
const spire = (x, y, w, h) => `M${r1(x - w / 2)} ${r1(y)}V${r1(y - h * 0.7)}L${r1(x)} ${r1(y - h)}L${r1(x + w / 2)} ${r1(y - h * 0.7)}V${r1(y)}Z`;
const flat = (cx, cy, k, body) => `<g transform="translate(${cx} ${cy}) scale(1 ${k}) translate(${-cx} ${-cy})">${body}</g>`;
const fireball = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 1.8)}" fill="#ff8a2a" opacity=".35" filter="url(#glow)"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#fire)"/><circle cx="${r1(x - r * 0.2)}" cy="${r1(y - r * 0.2)}" r="${r1(r * 0.45)}" fill="#fff6c4"/>`;
const waves = (R, n, x0, x1, y0, y1, color, op = 0.6) => stroke(Array.from({ length: n }, () => { const x = between(R, x0, x1), y = between(R, y0, y1), w = between(R, 4, 10); return `M${r1(x)} ${r1(y)}q${r1(w / 2)} -2 ${r1(w)} 0`; }).join(''), 0.7, color, `opacity="${op}"`);
const ship = (x, y, s, a = 0, fill = SIL) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-20 0Q-16 8 0 8Q16 8 22 -2L24 -8L18 -2Z" fill="${fill}"/><path d="M0 0V-24M-10 0V-16" stroke="${fill}" stroke-width="1.6"/><path d="M1 -22Q12 -16 14 -4H1ZM-9 -15Q-2 -10 -1 -3H-9Z" fill="${fill}"/></g>`;
const glow = (d, w, color, op = 0.8) => stroke(d, w * 3, color, `opacity="${op * 0.5}" filter="url(#glow)"`) + stroke(d, w, color, `opacity="${op}"`);
const sunDisc = (x, y, r, col = '#fff2b0') => pool(`sd${x}${y}`, x, y, r * 3, col, 0.7) + rays(x, y, r * 1.3, r * 2.4, 16, col, 1.2, 0.6) + circ(x, y, r, col) + circ(x, y, r * 0.6, '#ffffff');
const stag = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${solid(smooth([[-20, 0], [-18, -12], [-4, -14], [10, -12], [16, -4], [10, 4], [-12, 4]]) + taper([[10, -10, 7], [18, -22, 5], [22, -28, 4]]) + 'M20 -32L30 -30L34 -26L26 -24L20 -26Z' + taper([[10, 2, 3.4], [12, 12, 2.4], [12, 20, 1.8]]) + taper([[6, 2, 3.4], [4, 12, 2.4], [6, 20, 1.8]]) + taper([[-16, 0, 4], [-18, 10, 2.6], [-16, 20, 1.8]]) + taper([[-12, 2, 4], [-10, 12, 2.6], [-12, 20, 1.8]]) + 'M-20 -8l-4 -4 2 6Z', SIL)}${stroke('M22 -32C18 -44 10 -48 4 -50M18 -42l-8 -2M14 -46l-2 -8M24 -32C28 -44 36 -50 42 -50M30 -44l6 -6M34 -48l2 -6', 1.4, SIL)}</g>`;
const spirit = (x, y, s, col = '#fffbe8') => { const d = smooth([[x, y - 6 * s], [x + 4 * s, y - 3 * s], [x + 3.4 * s, y + 6 * s], [x + 1 * s, y + 14 * s, 0], [x - 2 * s, y + 9 * s], [x - 3.6 * s, y + 4 * s], [x - 4 * s, y - 3 * s]]); return path(d, col, 'opacity=".55" filter="url(#glow)"') + path(d, col, 'opacity=".85"') + circ(x - 1.3 * s, y - 1.6 * s, 0.7 * s, '#3a2a5a') + circ(x + 1.3 * s, y - 1.6 * s, 0.7 * s, '#3a2a5a'); };
const grave = (x, y, s) => `M${r1(x - 4 * s)} ${r1(y)}V${r1(y - 7 * s)}a${r1(4 * s)} ${r1(4 * s)} 0 0 1 ${r1(8 * s)} 0V${r1(y)}Z`;
const horse = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${solid(smooth([[-20, 0], [-18, -12], [-2, -14], [12, -12], [18, -4], [12, 4], [-12, 4]]) + taper([[12, -10, 8], [20, -22, 6], [24, -28, 5]]) + 'M22 -32L34 -28L36 -24L26 -22L22 -26Z' + 'M24 -32l1 -5 3 4Z' + taper([[12, 2, 4], [22, 8, 3], [28, 6, 2.4]]) + taper([[8, 2, 4], [14, 12, 3], [22, 14, 2.4]]) + taper([[-16, 0, 5], [-26, 8, 3.4], [-32, 12, 2.4]]) + taper([[-12, 2, 5], [-16, 12, 3.4], [-22, 16, 2.4]]) + taper([[-20, -6, 3], [-30, -2, 2], [-34, 6, 1]]) + taper([[-2, -13, 6], [2, -8, 4.4], [1, -1, 3.4], [4, 1, 2.6]]) + 'M2 -1h5l1 2h-6Z' + taper([[0, -14, 5], [0, -26, 4.4], [-1, -29, 3.6]]) + taper([[0, -24, 2.2], [8, -30, 1.6], [12, -40, 1.2]]) + 'M-1 -35.5a3.6 4 0 1 0 .01 0Z' + 'M-5 -36.5Q-1 -43 3.4 -36.5Z' + taper([[-1, -40.5, 1.4], [-6, -42, 1], [-10, -40, 0.6]]), SIL)}</g>`;
const warrior = (x, y, h, v = 0) => { const k = h / 20, P = (d) => `<g transform="translate(${r1(x)} ${y}) scale(${r1(k)})">${d}</g>`; const spearUp = v % 2 === 0; return P(solid(taper([[-0.8, -9, 2.4], [-2, -4.5, 1.9], [-3, 0, 1.6]]) + taper([[0.8, -9, 2.4], [2, -4.5, 1.9], [3.2, 0, 1.6]]) + smooth([[-3, -9.5], [-3.6, -15], [-2, -16.6], [2, -16.6], [3.6, -15], [3, -9.5]]) + 'M0 -20.4a1.7 1.9 0 1 0 .01 0Z' + 'M-2.3 -18.2Q0 -22.6 2.3 -18.2Z' + taper([[-3, -15.5, 1.6], [-5, -13, 1.3], [-5.4, -11.5, 1.1]]) + 'M3 -12.5a3.2 3.2 0 1 0 .01 0Z') + (spearUp ? stroke('M-5.4 -4V-27', 0.8) + path('M-6.4 -26.6L-5.4 -30.4L-4.4 -26.6Z', SIL) : stroke('M-8 -10L-3 -26', 0.8) + path('M-3.8 -25.6L-2.4 -29.2L-2.2 -25.2Z', SIL))); };
const rot = ([px, py], [cx, cy], deg) => { const a = (deg * Math.PI) / 180, dx = px - cx, dy = py - cy; return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)]; };

/* ------------------------------------------------------------------ white-black-green */

/** WBG sorcery 6: a robed priestess raising a golden sun-staff over a violet-misted graveyard as great green roots burst from the graves and lift pale spirits into the light. */
export function swbg6() {
  const R = rng(98006);
  const p = biped({ x: 46, ground: 124, h: 50, build: 0.95, robe: 1, armL: [0.6, 1.2, 1.0, 2.3], armR: [0.5, -1.2, 0.8, -2.7] });
  const [sx, sy] = p.hands.R;
  const graves = [[96, 118, 1.8], [124, 114, 1.6], [150, 118, 1.8], [176, 114, 1.5], [80, 110, 1.1]];
  const rootPts = graves.slice(0, 4).map(([x, y], i) => [[x + 6, y - 4, 7], [x + 6 + between(R, -6, 6), y - 26, 5], [x + 6 + between(R, -10, 10), y - 48 - i * 4, 3], [x + 6 + between(R, -8, 8), y - 64 - i * 4, 1]]);
  return svg(defsWBG(), [
    rect('url(#sky)'), sunDisc(sx + 2, 30, 7), pool('vm', 130, 112, 70, '#9a5aff', 0.55),
    g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 8, 108, between(R, 22, 34), '#1a2a1e'))), ridge(R, 106, 2, 6, '#1e2418'),
    ground(116, '#1e1a28'),
    path(cloud(120, 108, 30) + cloud(170, 112, 26), '#b08aff', 'opacity=".35" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path(rootPts.map((p) => taper(p)).join(''), SIL), path(graves.map(([x, y, s]) => grave(x, y, s)).join(''), SIL), fig(p), path(cowl(p), SIL), stroke(`M${r1(sx)} ${r1(sy - 10)}L${r1(sx - 2)} 124`, 1.6, SIL)]),
    circ(sx, sy - 12, 3, '#fff2b0', 'filter="url(#glow)"'), circ(sx, sy - 12, 1.8, '#ffffff'), rays(sx, sy - 12, 4, 10, 10, '#fff2b0', 0.8, 0.8),
    beam(sx, sy - 12, 140, 60, 1, 22, '#fff2b0', 0.18),
    ...rootPts.map((p) => glow(smooth(p.map(([x, y]) => [x, y]), false), 0.9, '#5ad05a')),
    ...rootPts.map((p, i) => fern(p[1][0], p[1][1], 12, -0.4 - (i % 2) * 2.2, 0.12, '#6ae06a') + fern(p[2][0], p[2][1], 9, -2.6 + (i % 2) * 2.2, -0.12, '#6ae06a')),
    spirit(108, 50, 1.3), spirit(140, 38, 1.5), spirit(170, 54, 1.1),
    sparkles(R, 10, 90, 20, 190, 90, '#fff2b0', 1.6), specks(R, 30, 80, 70, 200, 116, '#c08aff', 0.3, 1.1), specks(R, 16, 80, 40, 200, 100, '#7aff7a', 0.3, 0.9),
  ]);
}

/** WBG sorcery 7: a colossal antlered forest ancient with a bone-white skull face rising out of a violet bog under a golden sunburst, tiny pines and an army at its feet. */
export function swbg7() {
  const R = rng(98007);
  const b = biped({ x: 100, ground: 172, h: 140, build: 1.35, armL: [1.4, 0.4, 2.6, -0.8], armR: [1.4, 0.4, 2.6, -0.8] });
  const [hx, hy] = b.head, u = b.unit;
  const antler = (d) => `M${r1(hx + d * 8)} ${r1(hy - 12)}C${r1(hx + d * 22)} ${r1(hy - 30)} ${r1(hx + d * 30)} ${r1(hy - 36)} ${r1(hx + d * 44)} ${r1(hy - 40)}M${r1(hx + d * 20)} ${r1(hy - 25)}l${r1(d * -2)} -14M${r1(hx + d * 30)} ${r1(hy - 33)}l${r1(d * 4)} -12M${r1(hx + d * 38)} ${r1(hy - 38)}l${r1(d * 10)} -4`;
  return svg(defsWBG(), [
    rect('url(#sky)'), pool('sun', 100, 30, 90, '#ffe8a0', 0.75), rays(100, 30, 30, 120, 24, '#fff2b0', 1.4, 0.35),
    path(cloud(30, 50, 26) + cloud(176, 44, 28), '#6a4a9a', 'opacity=".5" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [fig(b), stroke(antler(-1) + antler(1), 3, SIL), ...[-1, 1].map((d) => taper([[b.hands[d < 0 ? 'L' : 'R'][0], b.hands[d < 0 ? 'L' : 'R'][1], 4], [b.hands[d < 0 ? 'L' : 'R'][0] + d * 6, b.hands[d < 0 ? 'L' : 'R'][1] - 10, 2], [b.hands[d < 0 ? 'L' : 'R'][0] + d * 2, b.hands[d < 0 ? 'L' : 'R'][1] - 18, 0.6]])).map((d) => path(d, SIL)).join('')]),
    path(skullD(hx, hy - 2, u * 0.11), '#ece0c8'), circ(hx - u * 0.26, hy - 1, u * 0.13, '#5aff6a', 'filter="url(#soft)"'), circ(hx + u * 0.26, hy - 1, u * 0.13, '#5aff6a', 'filter="url(#soft)"'),
    glow(`M${r1(hx - 14)} ${r1(b.shoulderY + 6)}c6 14 -4 26 4 44M${r1(hx + 12)} ${r1(b.shoulderY + 8)}c-6 16 6 22 -2 46M${r1(hx - 34)} ${r1(b.shoulderY + 4)}c-4 6 -12 4 -16 12M${r1(hx + 34)} ${r1(b.shoulderY + 4)}c4 6 12 4 16 12`, 1.2, '#5ad05a'),
    fern(hx - 30, b.shoulderY, 10, -2.2, 0.2, '#6ae06a'), fern(hx + 30, b.shoulderY, 10, -0.9, -0.2, '#6ae06a'),
    g('', Array.from({ length: 16 }, (_, i) => pine(i * 13 + 2, 124, between(R, 10, 16), '#0e1a12'))),
    ground(122, '#1e1230'), path('M-6 122Q100 114 206 122V146H-6Z', '#8a4aff', 'opacity=".45" filter="url(#glow)"'), path('M-6 126Q100 120 206 126V146H-6Z', '#1a0e28'),
    troop(R, 8, 52, 134, 7, SIL), troop(R, 150, 194, 134, 7, SIL),
    path(cloud(60, 124, 22) + cloud(140, 124, 22), '#c8a8ff', 'opacity=".4" filter="url(#smoke)"'),
    specks(R, 40, 0, 0, 200, 120, '#fff2b0', 0.3, 1.1), specks(R, 30, 0, 100, 200, 140, '#b07aff', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ white-black-red */

/** WBR sorcery 6: a helmed warlord galloping astride his warhorse, lifting a blazing sun banner in his fist before a charging horde of spear-and-shield warriors, a fortress burning under a violet storm as gold sunlight breaks through. */
export function swbr6() {
  const R = rng(98106);
  const hr = horseRider(96, 120, 0.94, { rider: true, lean: 0.5, arm: [4, -9, 6.4, -18] }), [hx, hy] = hr.hand, px = r1(hx), top = r1(hy - 30);
  const left = [[8, 120, 15], [20, 118, 13], [32, 121, 15], [44, 117, 12], [56, 120, 14]], right = [[136, 120, 14], [148, 117, 12], [160, 121, 15], [172, 118, 13], [186, 121, 15]];
  return svg(defsWBR(), [
    rect('url(#sky)'), path(cloud(40, 26, 34) + cloud(120, 18, 30) + cloud(180, 30, 30), '#3a0e3a', 'opacity=".75" filter="url(#smoke)"'),
    beam(150, -4, 120, 120, 6, 30, '#fff0b0', 0.25), pool('sun', 150, 20, 40, '#fff2b0', 0.6),
    zap(bolt(30, 0, 48, 50, 98161, 6, 6), 1.2, '#b060ff', '#f0d8ff'),
    path(tower(168, 100, 14, 40) + tower(186, 100, 10, 30) + 'M150 100V80h40v20Z', '#1a0a14'),
    path(flames(R, 10, 150, 196, 84, 10, 26, 3, 7), 'url(#fire)'), ridge(R, 100, 2, 5, '#2a0e14'),
    ground(110, '#2a1010'),
    g('filter="url(#rim)"', [...left.map(([x, y, h], i) => warrior(x, y, h, i)), ...right.map(([x, y, h], i) => warrior(x, y, h, i + 1)), hr.svg, stroke(`M${px} ${r1(hy + 9)}V${top}`, 1.6, SIL)]), hr.detail,
    path(`M${px} ${top}q14 -4 26 2l-4 7 4 7q-12 -6 -26 -2Z`, 'url(#fire)'), path(flames(R, 4, px + 2.4, px + 22.4, top + 4, 4, 12, 2, 4), 'url(#fire)', 'opacity=".8"'),
    circ(px + 11.4, top + 8, 3.4, '#fff2b0', 'filter="url(#soft)"'), circ(px + 11.4, top + 8, 2.2, '#fffbe0'),
    path(cloud(70, 128, 26) + cloud(30, 126, 20), '#8a4a3a', 'opacity=".45" filter="url(#smoke)"'),
    specks(R, 40, 0, 20, 200, 120, '#ffb050', 0.3, 1.1), sparkles(R, 8, 120, 10, 200, 60, '#fff2b0', 1.6),
  ]);
}

/** WBR sorcery 7: a black-winged fallen angel with a golden halo and a burning sword descending on a city in flames as violet lightning splits the sky. */
export function swbr7() {
  const R = rng(98107);
  const a = biped({ x: 100, ground: 98, h: 52, build: 1.0, robe: 0.7, armL: [1.0, 0.8, 1.6, 1.8], armR: [0.8, -1.0, 1.2, -2.5] });
  const [hx, hy] = a.head, [sx, sy] = a.hands.R;
  return svg(defsWBR(), [
    rect('url(#sky)'), pool('h', hx, hy, 50, '#fff2b0', 0.5),
    zap(bolt(20, 0, 40, 70, 98171, 7, 7), 1.3, '#b060ff', '#f0d8ff'), zap(bolt(186, 0, 170, 64, 98172, 7, 7), 1.3, '#b060ff', '#f0d8ff'),
    path(cloud(30, 20, 30) + cloud(176, 16, 30), '#2a0a30', 'opacity=".7" filter="url(#smoke)"'),
    `<circle cx="${hx}" cy="${r1(hy - 2)}" r="9" fill="none" stroke="#fff2b0" stroke-width="2.2" filter="url(#glow)"/><circle cx="${hx}" cy="${r1(hy - 2)}" r="9" fill="none" stroke="#fffbe0" stroke-width="1"/>`,
    path(Array.from({ length: 9 }, (_, i) => (i % 3 ? house(i * 22 + 2, 126, 1.6) : tower(i * 22 + 8, 126, 9, 26 + (i % 2) * 8))).join(''), '#1a0a14'),
    path(flames(R, 16, 0, 200, 126, 8, 26, 3, 8), 'url(#fire)'), ground(124, '#2a0c0c'),
    g('filter="url(#rim)"', [path(spreadWing(hx - 8, a.shoulderY + 4, 70, 30, -1, 7) + spreadWing(hx + 8, a.shoulderY + 4, 70, 30, 1, 7), SIL), fig(a)]),
    path(blade(sx, sy + 2, -70, 34, 3.4), 'url(#fire)', 'filter="url(#soft)" opacity=".8"'), path(blade(sx, sy + 2, -70, 34, 2.4), 'url(#fire)'),
    path(flames(R, 5, sx + 4, sx + 16, sy - 20, 6, 14, 2, 4), 'url(#fire)', 'opacity=".8"'),
    path(cloud(100, 128, 40), '#5a1a2a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 50, 0, 60, 200, 130, '#ffb050', 0.3, 1.2), sparkles(R, 6, 70, 20, 130, 50, '#fff2b0', 1.4),
  ]);
}

/** WBR sorcery 8: a horned high priest on a crag summons a gold-rimmed violet rift across the sky that rains meteors of fire on a walled city, tiny armies fleeing across the plain. */
export function swbr8() {
  const R = rng(98108);
  const p = biped({ x: 30, ground: 112, h: 40, build: 1.0, robe: 0.8, armL: [1.0, -0.8, 1.6, -2.2], armR: [1.0, -0.8, 1.6, -2.2] });
  const rift = smooth([[30, 30], [60, 16], [100, 8], [140, 12], [180, 26], [140, 34], [100, 40], [60, 38]]);
  const meteors = [[70, 70, 5], [118, 84, 6], [158, 66, 4.5], [96, 56, 3.5], [182, 92, 3.5]];
  return svg(defsWBR([`<radialGradient id="rift" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#e0a0ff"/><stop offset=".7" stop-color="#6a1aa8"/><stop offset="1" stop-color="#20063a"/></radialGradient>`]), [
    rect('url(#sky)'), path(rift, '#fff2b0', 'opacity=".7" filter="url(#smoke)"'), path(rift, 'url(#rift)'), stroke(rift, 1.4, '#fff2b0'),
    rays(100, 24, 10, 26, 14, '#ffffff', 0.8, 0.5),
    ...meteors.map(([x, y, r]) => beam(x - 6, y - 40, x, y, 0.5, r * 0.9, 'url(#fire)', 0.75) + fireball(x, y, r)),
    path(tower(80, 122, 12, 30) + tower(124, 122, 12, 34) + 'M74 122V104H130V122Z' + tower(100, 122, 14, 44) + house(140, 122, 2) + house(150, 122, 1.6) + house(60, 122, 1.8), '#1a0a14'),
    path(flames(R, 14, 60, 160, 122, 8, 30, 3, 8), 'url(#fire)'), pool('ci', 110, 116, 50, '#ff7a1a', 0.45),
    ground(122, '#2a0c0c'), path('M-6 112L60 114L54 146H-6Z', '#140810'),
    g('filter="url(#rim)"', [fig(p), path(p.head[0] ? `M${p.head[0] - 3} ${p.head[1] - 2}q-4 -6 -2 -10q1 6 4 7ZM${p.head[0] + 3} ${p.head[1] - 2}q4 -6 2 -10q-1 6 -4 7Z` : '', SIL), troop(R, 70, 130, 136, 6, SIL), troop(R, 150, 196, 138, 6, SIL)]),
    ...[p.hands.L, p.hands.R].map(([x, y]) => circ(x, y, 2.4, '#e0a0ff', 'filter="url(#glow)"')),
    glow(`M${r1(p.hands.R[0])} ${r1(p.hands.R[1])}Q50 40 60 34`, 0.8, '#d08aff'),
    specks(R, 60, 0, 30, 200, 130, '#ffb050', 0.3, 1.2), sparkles(R, 10, 40, 10, 180, 40, '#f0d8ff', 1.6),
  ]);
}

/* ------------------------------------------------------------------ white-red-green */

/** WRG sorcery 3: a tribal shaman kneeling at a sun-carved standing stone in a forest clearing, lifting a burning offering bowl as a stag steps out of the ferns to watch. */
export function swrg3() {
  const R = rng(98203);
  const s = kneelR(70, 122, 44, -1, { armL: [-0.4, -0.8, -0.9, -2.0], armR: [0.4, -1.0, 0.6, -2.3] });
  const [lx, ly] = s.b.hands.L, [rx, ry] = s.b.hands.R, bx = (lx + rx) / 2, by = Math.min(ly, ry) - 2;
  return svg(defsWRG(), [
    rect('url(#sky)'), pool('sun', 120, 70, 70, '#fff2b0', 0.6),
    g('', Array.from({ length: 9 }, (_, i) => oak(R, i * 25 + 2, 112, between(R, 36, 52), '#1e3418'))), ridge(R, 112, 2, 6, '#22361a'),
    ground(120, '#2a2412'),
    g('filter="url(#rim)"', [path('M104 122L106 82Q114 74 124 82L126 122Z', SIL), stag(168, 104, 0.85, -1), s.svg, path(`M${r1(bx - 6)} ${r1(by)}h12l-3 4h-6Z`, SIL)]),
    circ(115, 94, 6, 'none', 'stroke="#ffd860" stroke-width="1.2"'), rays(115, 94, 7.5, 11, 10, '#ffd860', 0.9, 0.9), circ(115, 94, 2.4, '#ffd860'),
    path(flames(R, 5, bx - 4, bx + 4, by, 6, 14, 2, 4), 'url(#fire)'), pool('bw', bx, by - 4, 18, '#ffb040', 0.6),
    fern(4, 124, 26, -1.3, 0.1, '#3a7a26'), fern(196, 124, 24, -1.9, -0.1, '#3a7a26'), fern(150, 124, 18, -1.5, 0.08, '#3a7a26'),
    eye(144, 75, 1, '#ffe04a', -1),
    specks(R, 20, 50, 60, 120, 110, '#ffb050', 0.3, 1), specks(R, 16, 120, 40, 200, 110, '#d0ff8a', 0.3, 0.9),
  ]);
}

/** WRG sorcery 6: a great horned behemoth charging across a burning savanna, a sun-priest riding on its back and raising a golden spear that blazes like the sun. */
export function swrg6() {
  const R = rng(98206);
  const body = smooth([[46, 92], [56, 76], [80, 68], [102, 58], [120, 62], [136, 72], [142, 84], [138, 100], [118, 106], [88, 108], [62, 106], [48, 100]]);
  const head = smooth([[128, 72], [144, 74], [160, 86], [172, 98], [168, 108], [152, 106], [138, 96], [130, 88]]);
  const horns2 = 'M163 101C167 92 169 84 168 72C174 84 175 96 172 105ZM152 94L155 82L160 95Z';
  const legs = taper([[128, 96, 16], [140, 110, 13], [146, 119, 12]]) + taper([[118, 98, 15], [115, 110, 12], [121, 119, 11]]) + taper([[64, 98, 18], [56, 110, 14], [49, 119, 12]]) + taper([[78, 100, 16], [84, 112, 13], [80, 120, 11]]);
  const rd = biped({ x: 96, ground: 77, h: 32, build: 1.0, armL: [0.8, 0.6, 1.4, 1.4], armR: [0.6, -1.2, 0.9, -2.6] });
  const [sx, sy] = rd.hands.R;
  const legsR = taper([[94, rd.hipY, 4], [90, rd.hipY + 5, 3], [92, rd.hipY + 12, 2.4]]);
  return svg(defsWRG(), [
    rect('url(#sky)'), sunDisc(40, 34, 10),
    g('', Array.from({ length: 5 }, (_, i) => oak(R, i * 46 + 10, 116, between(R, 28, 40), '#1e3a1a'))),
    path(flames(R, 14, -5, 70, 124, 12, 34, 5, 11), 'url(#fire)', 'opacity=".9"'), path(flames(R, 8, 170, 205, 124, 10, 28, 5, 10), 'url(#fire)', 'opacity=".85"'),
    ground(122, '#3a2a10'), path('M-6 122H206V128H-6Z', '#4a6a1a', 'opacity=".7"'),
    ...[[30, 118, 14], [44, 122, 10], [16, 114, 10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.5}" fill="#8a6a3a" opacity=".55" filter="url(#smoke)"/>`),
    g(`filter="url(#rim)" fill="${SIL}"`, [solid(legs + body + head + horns2 + 'M139 75c-3 -7 2 -10 6 -4z' + taper([[48, 88, 2.4], [40, 92, 1.4]]) + legsR, SIL), `<clipPath id="rc"><rect x="0" y="0" width="200" height="${r1(rd.hipY + 2)}"/></clipPath><g clip-path="url(#rc)">${fig(rd)}</g>`, stroke(`M${r1(sx)} ${r1(sy + 22)}L${r1(sx + 2)} ${r1(sy - 18)}`, 1.4, SIL)]),
    circ(sx + 2, sy - 20, 3.4, '#fff2b0', 'filter="url(#glow)"'), rays(sx + 2, sy - 20, 4, 11, 12, '#fff2b0', 0.8, 0.9), circ(sx + 2, sy - 20, 2, '#ffffff'),
    stroke('M110 64C104 80 106 94 112 106M74 72C70 84 72 96 76 106', 0.8, '#7ae04a', 'opacity=".6"'),
    eye(150, 86, 0.8, '#ffe04a'), stroke('M20 80h24M10 90h20M24 100h18', 0.8, '#ffd08a', 'opacity=".5"'),
    specks(R, 30, 0, 50, 120, 130, '#ffb050', 0.3, 1), specks(R, 12, 120, 30, 200, 80, '#c8ff8a', 0.3, 0.9),
  ]);
}

/** WRG sorcery 7: a titan of living stone with lava cracks and a mane of vines lifting a blazing sun-disc above the jungle, tiny hunters and treetops at its knees. */
export function swrg7() {
  const R = rng(98207);
  const t = biped({ x: 100, ground: 164, h: 122, build: 1.35, armL: [0.9, -1.2, 1.2, -2.6], armR: [0.9, -1.2, 1.2, -2.6] });
  const [hx, hy] = t.head, sy = t.hands.L[1] - 8;
  const cracks = `M${hx - 10} ${t.shoulderY + 10}l6 10 -4 8 6 12M${hx + 12} ${t.shoulderY + 6}l-4 12 6 6 -2 14M${hx} ${t.shoulderY + 30}l4 8 -6 10M${hx - 30} ${t.shoulderY + 6}l-6 -8 -4 -10M${hx + 30} ${t.shoulderY + 6}l6 -8 4 -10`;
  return svg(defsWRG(), [
    rect('url(#sky)'), sunDisc(100, sy, 15),
    path(cloud(30, 70, 26) + cloud(172, 66, 26), '#c86a3a', 'opacity=".45" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [fig(t), path(`M${hx - 12} ${hy - 6}l-6 -10 9 4ZM${hx + 12} ${hy - 6}l6 -10 -9 4Z`, SIL)]),
    glow(cracks, 1.1, '#ff7a1a', 0.95), circ(hx - 4, hy, 1.4, '#ffd04a'), circ(hx + 4, hy, 1.4, '#ffd04a'),
    glow(`M${hx - 16} ${hy - 6}c-8 10 -10 20 -20 26M${hx + 16} ${hy - 6}c8 10 10 20 20 26M${hx - 8} ${hy - 10}c-4 14 -10 18 -14 30M${hx + 8} ${hy - 10}c4 14 10 18 14 30`, 1, '#5ad04a'),
    beam(100, sy, 100, sy + 30, 4, 20, '#fff2b0', 0.2),
    g('', Array.from({ length: 12 }, (_, i) => oak(R, i * 18 + 2, 136, between(R, 22, 30), '#1a3a16'))), ground(132, '#1e2a12'),
    troop(R, 20, 60, 136, 6, SIL), troop(R, 140, 180, 136, 6, SIL),
    specks(R, 40, 0, 0, 200, 130, '#ffd080', 0.3, 1.1), specks(R, 16, 0, 90, 200, 130, '#b0ff8a', 0.3, 0.9),
  ]);
}

/* ------------------------------------------------------------------ white-blue-black */

/** WUB sorcery 7: an archmage on a sea cliff lifting a city of white spires out of the ocean on a floating rock inside a vast golden rune circle, violet shadow chains trailing from its roots. */
export function swub7() {
  const R = rng(98307);
  const m = biped({ x: 30, ground: 110, h: 42, build: 0.95, robe: 1, armL: [1.0, -0.6, 1.4, -2.0], armR: [1.0, -1.0, 1.8, -2.4] });
  const rock = 'M88 76Q122 70 166 76L150 92L132 110L122 102L112 108L100 90Z';
  const city = spire(104, 77, 8, 22) + spire(116, 76, 10, 34) + spire(128, 75, 12, 48) + spire(140, 76, 10, 30) + spire(152, 77, 8, 20) + 'M96 77h66v-6h-66Z';
  return svg(defsWUB(), [
    rect('url(#sky)'), moon(170, 22, 6, '#e8f0ff', 2), specks(R, 40, 0, 0, 200, 60, '#ffffff', 0.2, 0.8),
    glyph(128, 64, 46, '#ffe08a', 12), circ(128, 64, 54, 'none', 'stroke="#ffe08a" stroke-width=".6" opacity=".6"'), pool('cg', 128, 64, 50, '#ffe08a', 0.3),
    ground(110, 'url(#sea)'), flat(128, 122, 0.28, vortex(128, 122, 40, '#8ac8ff', 7, 1.2)), pool('vo', 128, 120, 34, '#5a8aff', 0.5),
    path('M-6 108L50 110L60 146H-6Z', '#0e1020'),
    pool('vc', 126, 100, 30, '#9a4aff', 0.6),
    glow(Array.from({ length: 5 }, (_, i) => `M${112 + i * 7} ${96 + (i % 2) * 6}q${r1(between(R, -6, 6))} 10 ${r1(between(R, -4, 4))} 24`).join(''), 1.4, '#c080ff', 0.95),
    g('filter="url(#rim)"', [path(rock + city, SIL), fig(m), path(cowl(m), SIL), stroke(`M${r1(m.hands.R[0])} ${r1(m.hands.R[1] - 6)}L${r1(m.hands.R[0] + 3)} 110`, 1.4, SIL)]),
    ...[[116, 52], [128, 40], [140, 58]].map(([x, y]) => circ(x, y, 1.2, '#fff2b0')),
    beam(m.hands.L[0], m.hands.L[1], 100, 90, 1, 6, '#8ac8ff', 0.5), circ(m.hands.L[0], m.hands.L[1], 2.6, '#cfe8ff', 'filter="url(#glow)"'),
    waves(R, 18, 50, 200, 112, 140, '#a8d0ff', 0.55), sparkles(R, 10, 80, 10, 180, 70, '#fff2b0', 1.6),
  ]);
}

/* ------------------------------------------------------------------ white-blue-green */

/** WUG sorcery 3: a monk kneeling on one knee in a lotus pond at dawn, bending forward under a shaft of golden light with both hands cupped around a glowing green sapling, blue ripples spreading. */
export function swug3() {
  const R = rng(98403);
  const gy = 118, hip = [80, 97], sh = [92, 74], hd = [101, 66], hands = [112, 96];
  const monk = taper([[hip[0] - 1, hip[1], 13], [86, 86, 12], [sh[0], sh[1], 11]]) + taper([[sh[0] + 2, sh[1] - 2, 4.4], [hd[0] - 3, hd[1] + 3, 4]]) + `M${hd[0] - 5.6} ${hd[1]}a5.6 6 0 1 0 11.2 0a5.6 6 0 1 0 -11.2 0Z` +
    taper([[hip[0], hip[1], 9], [86, 116, 7], [66, 117, 5]]) + 'M66 113l-6 4.6h7Z' +
    taper([[hip[0] + 2, hip[1] - 2, 9], [100, 100, 7], [104, 116, 5.4]]) + 'M101 114h7l3 4h-11Z' +
    taper([[sh[0] - 1, sh[1] + 3, 5], [98, 90, 4], [hands[0] - 3, hands[1] + 1, 3.4]]) + `M${hands[0] - 5} ${hands[1] + 1}q3 4 7 0q-1 4 -3.5 4.4q-3 -0.4 -3.5 -4.4Z` +
    taper([[sh[0] + 3, sh[1] + 1, 5], [104, 86, 4], [hands[0] + 4, hands[1] - 1, 3.4]]) + `M${hands[0] + 1} ${hands[1] - 2}a3 3.2 0 1 0 6 0a3 3.2 0 1 0 -6 0Z`;
  const [cx, cy] = [hands[0] + 1, hands[1] - 1];
  const lotus = (x, y) => path(`M${x} ${y}q-6 -2 -6 -6q4 0 6 4q0 -6 0 -8q2 2 2 8q2 -4 6 -4q0 4 -6 6Z`, '#ffe8f0', 'opacity=".9"');
  return svg(defsWUG(), [
    rect('url(#sky)'), beam(cx + 16, -4, cx, gy, 6, 28, '#fff2b0', 0.35), pool('sun', cx + 16, 30, 50, '#fff2b0', 0.5),
    g('', Array.from({ length: 8 }, (_, i) => pine(i * 28 + 6, 98, between(R, 18, 28), '#1a3a3a'))), ridge(R, 98, 2, 6, '#1a3a36'),
    ground(104, 'url(#sea)'),
    ...[18, 28, 40].map((r) => flat(90, gy, 0.2, circ(90, gy, r, 'none', 'stroke="#a8e0ff" stroke-width="1.4" opacity=".7"'))),
    pool('sp', cx, cy - 10, 24, '#9aff8a', 0.75),
    g('filter="url(#rim)"', [solid(monk, SIL), path(`M${hd[0] - 6} ${hd[1] + 1}Q${hd[0] - 6} ${hd[1] - 8} ${hd[0] + 1} ${hd[1] - 7}Q${hd[0] - 3} ${hd[1] - 3} ${hd[0] - 3} ${hd[1] + 5}Z`, SIL)]),
    path(taper([[cx, cy + 2, 1.8], [cx - 0.6, cy - 9, 1.3], [cx + 0.6, cy - 18, 0.7]]), '#4ac04a'),
    path(`M${r1(cx - 0.4)} ${r1(cy - 7)}q-8 -1 -10 -8q7 0 10 6ZM${r1(cx)} ${r1(cy - 12)}q8 -1 10 -8q-7 0 -10 6ZM${r1(cx + 0.4)} ${r1(cy - 18)}q-3 -4 -1 -8q3 3 1 8Z`, '#8aff7a'),
    path(`M${hands[0] - 5} ${hands[1] + 1}q3 4 7 0`, 'none', 'stroke="#c8ffb0" stroke-width=".6" opacity=".8"'),
    lotus(24, 118), lotus(172, 116), lotus(44, 130), lotus(158, 130),
    path('M150 120a8 3 0 1 0 14 0a8 3 0 1 0 -14 0ZM30 124a8 3 0 1 0 14 0a8 3 0 1 0 -14 0Z', '#2a6a3a', 'opacity=".8"'),
    sparkles(R, 8, cx - 30, 40, cx + 30, 90, '#fff2b0', 1.4), specks(R, 16, cx - 20, 50, cx + 20, 100, '#c8ff9a', 0.3, 0.9),
  ]);
}

/** WUG sorcery 5: a sage on a sea cliff raising her staff as a giant sea turtle with a grove of trees on its shell surfaces from the glowing water beneath a golden rune circle. */
export function swug5() {
  const R = rng(98405);
  const p = biped({ x: 26, ground: 92, h: 40, build: 0.9, robe: 1, armL: [0.6, 1.2, 1.0, 2.4], armR: [0.8, -1.0, 1.4, -2.4] });
  const shell = 'M64 112Q76 70 120 66Q164 70 176 112Z';
  const plates = 'M90 84L104 100L136 100L150 84M104 100L98 112M136 100L142 112M120 68V100';
  const head = taper([[70, 106, 10], [58, 100, 8], [52, 94, 7]]) + smooth([[56, 90], [46, 86], [40, 90], [40, 98], [48, 100], [56, 98]]);
  const flippers = 'M74 110Q56 106 46 118Q62 120 76 116ZM168 110Q184 114 192 126Q176 124 164 116Z';
  return svg(defsWUG(), [
    rect('url(#sky)'), glyph(120, 30, 22, '#ffe08a', 10), pool('gl', 120, 30, 34, '#fff2b0', 0.45),
    ground(108, 'url(#sea)'), pool('wt', 120, 112, 70, '#6ae0ff', 0.45),
    path('M-6 92L40 94L48 146H-6Z', '#0e2a30'),
    beam(120, 44, 120, 66, 3, 14, '#fff2b0', 0.3),
    g('filter="url(#rim)"', [path(shell + flippers, SIL), solid(head, SIL), ...[96, 108, 120, 132, 144].map((x, i) => pine(x, 74 + Math.abs(x - 120) * 0.25, 16 + (i % 2) * 6, SIL)), fig(p), stroke(`M${r1(p.hands.R[0])} ${r1(p.hands.R[1] - 8)}L${r1(p.hands.R[0] + 2)} 92`, 1.4, SIL)]),
    stroke(plates, 1, '#4aa07a'), eye(45, 91, 0.9, '#ffe04a', -1),
    circ(p.hands.R[0], p.hands.R[1] - 9, 2.6, '#bfffd0', 'filter="url(#glow)"'),
    path('M40 112Q60 104 76 114Q60 118 40 112ZM160 114Q176 106 196 114Q180 120 160 114Z', '#e8fbff', 'opacity=".75"'),
    waves(R, 16, 0, 200, 112, 140, '#c8f4ff', 0.6), specks(R, 20, 60, 70, 180, 110, '#c8ff9a', 0.3, 1), sparkles(R, 6, 90, 10, 150, 50, '#fff2b0', 1.4),
  ]);
}

/** WUG sorcery 7: a colossal world-tree with a branching trunk and a ragged leafy crown rising from a rocky isle in the sea, a golden sun blazing through its leaves and waterfalls spilling between its spreading roots, tiny ships below. */
export function swug7() {
  const R = rng(98407);
  const trunk = taper([[100, 118, 22], [98, 96, 16], [101, 76, 13], [100, 64, 11]]);
  const branches = taper([[100, 70, 8], [84, 54, 6], [66, 44, 4], [46, 40, 1.6]]) + taper([[100, 68, 8], [118, 52, 6], [136, 44, 4], [156, 40, 1.6]]) +
    taper([[100, 64, 7], [94, 48, 5], [86, 34, 3], [80, 26, 1.4]]) + taper([[101, 64, 7], [108, 46, 5], [116, 32, 3], [124, 24, 1.4]]) +
    taper([[84, 54, 3.6], [80, 38, 2.4], [74, 28, 1.2]]) + taper([[118, 52, 3.6], [124, 36, 2.4], [130, 28, 1.2]]) + taper([[66, 44, 2.6], [56, 32, 1.6], [50, 28, 0.8]]) + taper([[136, 44, 2.6], [148, 32, 1.6], [154, 28, 0.8]]);
  const roots = [[94, 112, 50, 126], [96, 114, 66, 136], [104, 112, 150, 126], [104, 114, 134, 136], [98, 116, 84, 142], [102, 116, 116, 142]].map(([x0, y0, x1, y1]) => taper([[x0, y0, 7], [(x0 * 2 + x1) / 3, y0 + 3, 5], [(x0 + x1 * 2) / 3 + between(R, -3, 3), (y0 + y1) / 2 + 2, 3], [x1, y1, 0.8]]) + taper([[(x0 + x1) / 2, y0 + 6, 2.4], [(x0 + x1) / 2 + (x1 > x0 ? 2 : -2), y1 + 4, 0.6]])).join('');
  const lobes = [];
  for (let i = 0; i < 90; i++) {
    const a = between(R, 0, Math.PI * 2), rr = Math.sqrt(R()), x = 100 + Math.cos(a) * rr * 62, y = 38 + Math.sin(a) * rr * 18 - (1 - Math.abs(Math.cos(a)) * rr) * 4;
    const r = between(R, 3, 8) * (1.1 - rr * 0.4);
    lobes.push(`M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r * 0.85)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r * 0.85)} 0 1 0 ${r1(-2 * r)} 0Z`);
  }
  const isle = 'M66 124Q78 114 100 113Q122 114 134 124Q120 128 100 128Q80 128 66 124Z';
  return svg(defsWUG(), [
    rect('url(#sky)'), pool('cs', 100, 30, 90, '#fff2b0', 0.7), rays(100, 30, 20, 110, 20, '#fff6c8', 1.4, 0.3),
    ground(118, 'url(#sea)'),
    ...[[76, 120], [92, 122], [112, 122], [128, 120]].map(([x, y]) => path(`M${x - 2} ${y}h4l2 ${146 - y}h-8Z`, '#c8f0ff', 'opacity=".6"') + path(`M${x - 1} ${y}h2l1 ${146 - y}h-4Z`, '#ffffff', 'opacity=".7"')),
    g('filter="url(#rim)"', [solid(isle + trunk + branches + roots + lobes.join(''), SIL)]),
    pool('sg', 100, 38, 24, '#fff2b0', 0.8), sunDisc(100, 38, 5),
    specks(R, 70, 40, 22, 160, 56, '#7aff7a', 0.4, 1.4, 0.95), specks(R, 20, 44, 22, 156, 56, '#e8ff9a', 0.3, 0.9),
    path(cloud(30, 138, 26) + cloud(170, 138, 26), '#e8fbff', 'opacity=".4" filter="url(#smoke)"'),
    ship(24, 128, 0.42), ship(178, 130, 0.38), path('M10 70l4 -3 4 3M24 62l3 -2 3 2M170 72l4 -3 4 3M184 62l3 -2 3 2', 'none', `stroke="${SIL}" stroke-width=".9"`),
    waves(R, 16, 0, 200, 120, 140, '#c8f4ff', 0.55), sparkles(R, 10, 30, 0, 170, 60, '#fff2b0', 1.6),
  ]);
}

/** WUG sorcery 8: an island-sized whale with a whole forest and a white temple on its back breaching from a glowing sea under a golden halo, tiny ships scattering. */
export function swug8() {
  const R = rng(98408);
  const whale = smooth([[14, 112], [30, 84], [62, 64], [104, 58], [146, 62], [176, 74], [192, 90], [188, 104], [170, 112], [140, 118], [80, 120], [40, 120]]);
  const fluke = 'M18 106L-2 88L4 104L-4 120L16 114Z';
  return svg(defsWUG(), [
    rect('url(#sky)'), pool('hl', 104, 36, 80, '#fff2b0', 0.65), circ(104, 36, 30, 'none', 'stroke="#fff2b0" stroke-width="2" opacity=".8" filter="url(#glow)"'), rays(104, 36, 32, 110, 24, '#fff2b0', 1.2, 0.3),
    ground(108, 'url(#sea)'), pool('sg', 100, 112, 90, '#6ae0ff', 0.4),
    g('filter="url(#rim)"', [path(whale + fluke, SIL), ...Array.from({ length: 11 }, (_, i) => { const x = 46 + i * 12; return x > 88 && x < 120 ? '' : pine(x, 64 + Math.abs(x - 104) * 0.12, between(R, 12, 20), SIL); }), path('M88 60h32v-2h-32Z' + 'M92 58V44h24V58ZM90 44l14 -9 14 9Z', SIL)]),
    path('M94 57v-12M99 57v-12M104 57v-12M109 57v-12M114 57v-12', 'none', 'stroke="#fff6d8" stroke-width="1.1"'), path('M91 44l13 -8 13 8', 'none', 'stroke="#fff6d8" stroke-width=".8"'),
    specks(R, 30, 46, 40, 164, 66, '#7aff7a', 0.3, 1), eye(176, 92, 1.4, '#ffe04a'),
    stroke('M176 104q-10 2 -20 0', 0.8, '#8ac8ff', 'opacity=".6"'),
    path('M-6 116Q30 100 60 118Q100 104 140 118Q170 102 206 116V146H-6Z', '#e8fbff', 'opacity=".55" filter="url(#soft)"'),
    ship(30, 132, 0.32, -14), ship(170, 134, 0.3, 12), ship(120, 136, 0.26, -6),
    waves(R, 18, 0, 200, 118, 140, '#c8f4ff', 0.6), specks(R, 30, 0, 90, 200, 120, '#ffffff', 0.4, 1.4, 0.8), sparkles(R, 10, 50, 0, 160, 50, '#fff2b0', 1.8),
  ]);
}

/* ------------------------------------------------------------------ white-blue-red */

/** WUR sorcery 6: a monk on a mountain peak above the clouds drawing blue lightning into one palm and red fire into the other, fusing them into a blazing golden sun mandala overhead. */
export function swur6() {
  const R = rng(98506);
  const m = biped({ x: 100, ground: 108, h: 42, build: 1.0, stance: 1.2, armL: [1.4, -0.6, 2.6, -1.4], armR: [1.4, -0.6, 2.6, -1.4] });
  const [lx, ly] = m.hands.L, [rx, ry] = m.hands.R;
  return svg(defsWUR(), [
    rect('url(#sky)'), glyph(100, 34, 26, '#ffe08a', 12), sunDisc(100, 34, 9),
    zap(bolt(0, 20, lx, ly, 98561, 7, 6), 1.4, '#5ab0ff', '#e8f6ff'), zap(bolt(-4, 50, lx, ly, 98562, 6, 5), 1, '#5ab0ff', '#e8f6ff'),
    beam(204, 30, rx, ry, 10, 2, 'url(#fire)', 0.85), fireball(186, 34, 5),
    glow(`M${lx} ${ly}Q${lx + 6} 46 92 40M${rx} ${ry}Q${rx - 6} 46 108 40`, 0.9, '#fff2b0'),
    path(cloud(30, 108, 40) + cloud(170, 110, 44) + cloud(100, 124, 50), '#f0e0ff', 'opacity=".7" filter="url(#smoke)"'),
    g('filter="url(#rim)"', [path('M60 146L84 110L94 106L106 106L116 110L140 146Z', SIL), fig(m)]),
    circ(lx, ly, 3, '#8ad0ff', 'filter="url(#glow)"'), circ(rx, ry, 3, '#ffa040', 'filter="url(#glow)"'),
    path(cloud(20, 132, 30) + cloud(180, 134, 30), '#ffe8d0', 'opacity=".6" filter="url(#smoke)"'),
    sparkles(R, 10, 60, 6, 140, 60, '#fff2b0', 1.6), specks(R, 20, 120, 20, 200, 90, '#ffb050', 0.3, 1), specks(R, 20, 0, 10, 80, 90, '#a8d8ff', 0.3, 1),
  ]);
}

/** WUR sorcery 7: a gold-crested storm dragon swooping out of a thunderhead, its horned head thrust down on a long neck to breathe fire from its jaws onto a fleet as blue lightning crackles from its wings over the raging sea. */
export function swur7() {
  const R = rng(98507);
  const H = [74, 62], hs = 1.3, hr = -38;
  const mouth = rot([H[0] - 25 * hs, H[1] + 3 * hs], H, hr);
  const body = smooth([[112, 62], [122, 48], [142, 44], [162, 50], [168, 60], [152, 68], [126, 70]]);
  const neck = taper([[122, 54, 14], [106, 48, 10], [90, 50, 8], [78, 58, 7]]);
  const tail = taper([[164, 58, 8], [180, 66, 5], [192, 80, 3], [186, 94, 1.6], [176, 96, 0.8]]);
  const legs = taper([[132, 66, 6], [128, 76, 4], [122, 82, 2.4]]) + taper([[154, 64, 7], [158, 76, 4.4], [152, 84, 2.6]]);
  const wR = membraneWing(140, 54, 48, 24, 1).skin, wL = membraneWing(128, 54, 40, 26, -1).skin;
  const head = `<path d="${HEADS.reptile({ horn: 1, open: 1 })}" transform="translate(${H[0]} ${H[1]}) rotate(${hr}) scale(${-hs} ${hs})"/>`;
  return svg(defsWUR(), [
    rect('url(#sky)'), path(cloud(40, 10, 40) + cloud(120, 4, 44) + cloud(186, 14, 36), '#1a2a5a', 'opacity=".85" filter="url(#smoke)"'),
    pool('sn', 150, 70, 40, '#fff2b0', 0.4),
    zap(bolt(24, 14, 14, 100, 98571, 7, 6), 1.3, '#5ab0ff', '#e8f6ff'), zap(bolt(186, 20, 196, 98, 98572, 7, 6), 1.3, '#5ab0ff', '#e8f6ff'),
    ground(104, 'url(#sea)'),
    `<g fill="${SIL}" filter="url(#rim)">${solid(wL + wR + body + neck + tail + legs, SIL)}${head}</g>`,
    g('filter="url(#rim)"', [ship(40, 116, 0.6, -6), ship(70, 124, 0.5, 8), ship(156, 120, 0.5, -4)]),
    path([[112, 47], [102, 45], [92, 47], [84, 52]].map(([x, y]) => `M${x - 2} ${y}l2 -6 2 6Z`).join(''), '#ffd860'),
    beam(mouth[0], mouth[1], 42, 112, 1.5, 12, 'url(#fire)', 0.92), fireball(44, 112, 7), path(flames(R, 6, 30, 82, 122, 6, 18, 3, 6), 'url(#fire)'),
    eye(...rot([H[0] - 12 * hs, H[1] - 4 * hs], H, hr), 1.2, '#ffe04a', -1),
    zap(bolt(176, 18, 186, 44, 98573, 4, 4), 0.8, '#5ab0ff', '#e8f6ff'), zap(bolt(100, 20, 92, 40, 98574, 4, 4), 0.8, '#5ab0ff', '#e8f6ff'),
    waves(R, 22, 0, 200, 106, 140, '#a8d0ff', 0.6), specks(R, 30, 0, 60, 120, 130, '#ffb050', 0.3, 1.1), sparkles(R, 6, 100, 60, 190, 90, '#fff2b0', 1.4),
  ]);
}

/** WUR sorcery 8: three monks on three peaks pouring white, blue and red beams into one blazing sun that cracks the sky and splits the sea below, tiny ships capsizing. */
export function swur8() {
  const R = rng(98508);
  const m1 = biped({ x: 22, ground: 96, h: 30, build: 1.0, robe: 0.8, armL: [0.6, 0.8, 1.0, 1.8], armR: [1.2, -1.0, 2.2, -2.0] });
  const m2 = biped({ x: 100, ground: 112, h: 30, build: 1.0, stance: 1.2, armL: [0.8, -1.2, 1.0, -2.6], armR: [0.8, -1.2, 1.0, -2.6] });
  const m3 = biped({ x: 178, ground: 98, h: 30, build: 1.0, robe: 0.8, armL: [1.2, -1.0, 2.2, -2.0], armR: [0.6, 0.8, 1.0, 1.8] });
  const S = [100, 34];
  return svg(defsWUR(), [
    rect('url(#sky)'), sunDisc(S[0], S[1], 14), ...[[60, 0], [140, 4], [170, 50], [30, 46]].map(([x, y], i) => zap(bolt(S[0], S[1], x, y, 98580 + i, 5, 5), 0.9, '#ffe8a0', '#ffffff')),
    ground(104, 'url(#sea)'), path('M76 104Q100 98 124 104L116 146H84Z', '#040a1e'), path('M76 104Q70 96 66 104ZM124 104Q130 96 134 104Z', '#e8f6ff', 'opacity=".8"'),
    path('M70 104L84 146M130 104L116 146', 'none', 'stroke="#a8e0ff" stroke-width="2" opacity=".7"'),
    beam(m1.hands.R[0], m1.hands.R[1], S[0] - 8, S[1] + 6, 1, 4, '#fff2b0', 0.85), beam(m2.hands.L[0] + 3, m2.hands.L[1], S[0], S[1] + 10, 1.5, 4, '#5ab0ff', 0.85), beam(m3.hands.L[0], m3.hands.L[1], S[0] + 8, S[1] + 6, 1, 4, 'url(#fire)', 0.9),
    g('filter="url(#rim)"', [path('M-6 146V100L10 96L36 98L56 146Z', SIL), path('M144 146L164 100L190 98L206 102V146Z', SIL), path('M86 146L92 114L108 114L114 146Z', SIL), fig(m1), fig(m2), fig(m3), ship(40, 124, 0.3, 40), ship(156, 128, 0.3, -36)]),
    sparkles(R, 12, 40, 0, 160, 70, '#fff2b0', 1.6), waves(R, 16, 0, 200, 110, 140, '#a8d0ff', 0.6), specks(R, 20, 0, 0, 200, 80, '#ffb050', 0.3, 1),
  ]);
}

/* ------------------------------------------------------------------ five-color */

/** WUBRG sorcery 5: five robed mages around a great rune circle each sending a beam of their color (gold, blue, violet, red, green) into a prism orb rising at its centre. */
export function swubrg5() {
  const R = rng(98605);
  const O = [100, 54];
  const spots = [[100, 92, 26, 0], [148, 104, 32, 1], [132, 126, 38, 2], [68, 126, 38, 3], [52, 104, 32, 4]];
  const ms = spots.map(([x, y, h, i]) => biped({ x, ground: y, h, build: 0.95, robe: 1, armL: x > 100 ? [0.6, 1.2, 1.0, 2.2] : [1.0, -0.6, 1.8, -1.6], armR: x < 100 ? [0.6, 1.2, 1.0, 2.2] : x === 100 ? [0.6, -1.2, 0.6, -2.6] : [1.0, -0.6, 1.8, -1.6] }));
  const hand = (b, x) => (x > 100 ? b.hands.L : x < 100 ? b.hands.R : b.hands.R);
  return svg(defs5(), [
    rect('url(#sky)'), specks(R, 40, 0, 0, 200, 70, '#ffffff', 0.2, 0.8),
    ground(96, '#141026'), flat(100, 112, 0.36, glyph(100, 112, 58, '#e8e0ff', 10)),
    ...spots.map(([x, y, , i]) => pool(`fp${i}`, x, y, 18, C5[i], 0.7)),
    ...spots.map(([x], i) => { const [hx, hy] = hand(ms[i], x); return beam(hx, hy, O[0], O[1], 0.8, 2.4, C5[i], 0.85); }),
    g('filter="url(#rim)"', ms.map((b, i) => fig(b) + path(cowl(b), SIL))),
    ...spots.map(([x], i) => { const [hx, hy] = hand(ms[i], x); return circ(hx, hy, 2.4, C5[i], 'filter="url(#glow)"'); }),
    pool('orb', O[0], O[1], 30, '#ffffff', 0.6),
    ...C5.map((c, i) => { const a0 = (i / 5) * Math.PI * 2 - Math.PI / 2, a1 = a0 + (Math.PI * 2) / 5; return path(`M${O[0]} ${O[1]}L${r1(O[0] + Math.cos(a0) * 11)} ${r1(O[1] + Math.sin(a0) * 11)}A11 11 0 0 1 ${r1(O[0] + Math.cos(a1) * 11)} ${r1(O[1] + Math.sin(a1) * 11)}Z`, c); }),
    circ(O[0], O[1], 4.6, '#ffffff'), circ(O[0], O[1], 11, 'none', 'stroke="#ffffff" stroke-width=".8"'),
    ...C5.map((c, i) => sparkles(R, 3, 30 + i * 30, 10, 50 + i * 30, 46, c, 1.6)),
  ]);
}

/** WUBRG sorcery 8: a crowned titan standing astride the mountains with arms flung wide as the sky splits into five great rays of gold, blue, violet, red and green from a blazing orb, tiny cities lit below. */
export function swubrg8() {
  const R = rng(98608);
  const t = biped({ x: 100, ground: 134, h: 96, build: 1.3, stance: 1.4, armL: [1.4, -0.8, 2.8, -1.8], armR: [1.4, -0.8, 2.8, -1.8] });
  const O = [100, 16];
  const wedge = (a, col) => { const s = (a - 13) * Math.PI / 180, e = (a + 13) * Math.PI / 180, L = 260; return path(`M${O[0]} ${O[1]}L${r1(O[0] + Math.cos(s) * L)} ${r1(O[1] + Math.sin(s) * L)}L${r1(O[0] + Math.cos(e) * L)} ${r1(O[1] + Math.sin(e) * L)}Z`, col, 'opacity=".42"'); };
  const angles = [178, 140, 90, 40, 2];
  const order = [1, 2, 0, 3, 4];
  return svg(defs5(), [
    rect('url(#sky)'), ...angles.map((a, i) => wedge(a, C5[order[i]])), ...angles.map((a, i) => wedge(a, C5[order[i]]).replace('opacity=".42"', 'opacity=".35" filter="url(#smoke)"')),
    pool('o', O[0], O[1], 40, '#ffffff', 0.9), circ(O[0], O[1], 9, '#ffffff'), ...C5.map((c, i) => circ(O[0] + Math.cos(i * 1.256 - 1.57) * 13, O[1] + Math.sin(i * 1.256 - 1.57) * 13, 2.6, c, 'filter="url(#soft)"')),
    ridge(R, 112, 6, 5, '#1a1430'),
    g('filter="url(#rim)"', [fig(t), path(crownOf(t, 1.2), SIL)]),
    ...[t.hands.L, t.hands.R].map(([x, y], i) => circ(x, y, 3.2, i ? '#ff5a1e' : '#5ab0ff', 'filter="url(#glow)"')),
    circ(t.head[0] - 2.4, t.head[1], 1.2, '#fff2b0'), circ(t.head[0] + 2.4, t.head[1], 1.2, '#fff2b0'),
    g('', [path('M-6 120L30 112L60 118L80 112L120 114L150 110L206 118V146H-6Z', '#0e0c1a')]),
    ...[[12, 0], [40, 1], [150, 3], [178, 4], [64, 2]].map(([x, i]) => pool(`c${x}`, x + 9, 128, 14, C5[i], 0.8) + path(house(x, 130, 1.4) + house(x + 8, 132, 1.2) + tower(x + 18, 132, 4, 10), SIL)),
    specks(R, 40, 0, 0, 200, 110, '#ffffff', 0.3, 1.1),
  ]);
}
