// Planeswalkers, part 6: three-, four- and five-color heroes, one champion per group, every color shown in the magic around them.
import { svg, lin, blur, rect, path, g, circ, ridge, peaks, specks, smooth, rimFilter, rng, between, r1, oak, pine, flame } from './kit.mjs';
import { taper } from './anatomy.mjs';
import { cloud } from './pairs1.mjs';
import { blade, fireGrad, flames, membraneWing } from './pairs2.mjs';
import { SIL, pool, fig, stroke, helmOf, beam, glyph, vortex, rays, sparkles, zap, bolt } from './spellkit.mjs';
import { hero, dot, shaft, cape, pauldrons, soldier, glowLine, runes, fireball, citadel, isle } from './pw5.mjs';

const defs = (stops, rim, extra = []) => [lin('sky', stops), fireGrad(), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('smoke', 4), ...extra];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const army = (pts, h = 11) => pts.map(([x, y]) => soldier(x, y, h)).join('');
/** A crown band with points sitting on the head. */
const crown = (b, n = 5, tall = 1) => { const u = b.unit, [hx, hy] = b.head, w = u * 0.62, top = hy - u * 0.55; let d = `M${r1(hx - w)} ${r1(top + u * 0.3)}`; for (let i = 0; i <= n; i++) { const x = hx - w + (2 * w * i) / n; d += `L${r1(x)} ${r1(top - (i % 2 ? 0 : u * 0.55 * tall))}`; } return d + `L${r1(hx + w)} ${r1(top + u * 0.3)}Z`; };
/** A cowl around the head (a visible neck below it). */
const cowl = (b, peak = 1) => { const u = b.unit, [hx, hy] = b.head; return smooth([[hx - u * 0.75, hy + u * 0.75], [hx - u * 0.95, hy - u * 0.1], [hx - u * 0.45, hy - u * 0.9], [hx, hy - u * (1.0 + 0.5 * peak), 0], [hx + u * 0.45, hy - u * 0.9], [hx + u * 0.95, hy - u * 0.1], [hx + u * 0.75, hy + u * 0.75]]); };
/** Curved horns rising from the head. */
const hornsOf = (b, k = 1) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => taper([[hx + d * u * 0.45, hy - u * 0.35, u * 0.42], [hx + d * u * 1.2 * k, hy - u * 0.7 * k, u * 0.3], [hx + d * u * 1.5 * k, hy - u * 1.5 * k, u * 0.18], [hx + d * u * 1.2 * k, hy - u * 2.1 * k, u * 0.06]])).join(''); };
/** Ram horns curling round beside the head. */
const ramHorns = (b) => { const u = b.unit, [hx, hy] = b.head; return [-1, 1].map((d) => taper([[hx + d * u * 0.4, hy - u * 0.5, u * 0.36], [hx + d * u * 1.0, hy - u * 0.8, u * 0.3], [hx + d * u * 1.3, hy - u * 0.2, u * 0.24], [hx + d * u * 1.0, hy + u * 0.3, u * 0.16], [hx + d * u * 0.75, hy + u * 0.05, u * 0.06]])).join(''); };
const orb = (x, y, r, c, id) => pool(id, x, y, r * 3, c, 0.85) + circ(x, y, r, c) + circ(x - r * 0.3, y - r * 0.3, r * 0.35, '#ffffff', 'opacity=".7"');
const chainLine = (x0, y0, x1, y1, c) => { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4)); let s = ''; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${i % 2 ? 1.1 : 2}" ry="${i % 2 ? 2 : 1.1}" fill="none" stroke="${c}" stroke-width=".8"/>`; } return s; };

/* ------------------------------------------------------------------ three colors */

/** BRG planeswalker 5: a savage beast-queen in a crown of bone horns, a bone spear raised high and a fist wreathed in fire, a blood moon over a burning jungle behind her. */
export function pbrg5() {
  const R = rng(98501);
  const b = hero(96, 126, 82, { build: 1.1, stance: 1.1, armL: [1.0, -0.6, 1.8, -1.6], armR: [0.7, 0.6, 1.6, 0.4] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, sp = shaft(b.hands.L, -100, 36, 40), [tx, ty] = sp.top;
  return svg(defs([[0, '#1a0410'], [0.5, '#7a1a20'], [1, '#c87a30']], '#ffb070'), [
    rect('url(#sky)'), circ(150, 34, 14, '#ff4a3a', 'filter="url(#soft)"'), pool('moon', 150, 34, 40, '#ff4a3a', 0.5),
    g('opacity=".8"', [oak(R, 20, 120, 50, '#1a2a10'), oak(R, 180, 122, 54, '#1a2a10'), oak(R, 150, 124, 40, '#1a2a10')]),
    path(flames(R, 10, 0, 60, 124, 8, 20, 4, 8) + flames(R, 10, 140, 200, 124, 8, 22, 4, 8), 'url(#fire)', 'opacity=".9"'),
    ground(124, '#140a06'),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.8, 0.2), SIL), fig(b), path(hornsOf(b, 1.1), SIL), stroke(sp.d, 2), path(`M${r1(tx - 2.4)} ${r1(ty + 3)}L${r1(tx)} ${r1(ty - 8)}L${r1(tx + 2.4)} ${r1(ty + 3)}Z`, SIL)]),
    path(`M${r1(tx - 2)} ${r1(ty + 3)}L${r1(tx)} ${r1(ty - 8)}L${r1(tx + 2)} ${r1(ty + 3)}Z`, '#f0e4d0'),
    fireball(R, rx + 3, ry - 2, 5, 'fist'),
    stroke(`M${r1(b.head[0] - u * 0.6)} ${r1(b.shoulderY + u * 1.4)}l${r1(u * 1.2)} ${r1(u * 0.5)}M${r1(b.head[0] - u * 0.5)} ${r1(b.shoulderY + u * 2.0)}l${r1(u * 1.1)} ${r1(u * 0.4)}`, 1, '#5ad040'),
    specks(R, 40, 0, 20, 200, 120, '#ffb060', 0.3, 1.1, 0.9), specks(R, 16, 0, 60, 200, 120, '#90ff70', 0.3, 0.9, 0.7),
  ]);
}

/** UBR planeswalker 4: a slender young sorcerer-prince in a long fitted coat and a thin gold circlet, a violet orb of secrets in one raised hand and a burning dagger held low in the other, blue lightning over his stormy palace. */
export function pubr4() {
  const R = rng(98502);
  const b = hero(96, 126, 86, { build: 0.66, stance: 0.7, armL: [0.9, -0.1, 1.2, -1.0], armR: [0.45, 1.0, 0.7, 1.8] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const coat = `M${r1(hx - u * 0.6)} ${r1(b.shoulderY + u * 0.2)}L${r1(hx - u * 0.9)} ${r1(b.hipY + u * 1.6)}L${r1(hx - u * 0.2)} ${r1(b.hipY + u * 1.2)}L${r1(hx + u * 0.2)} ${r1(b.hipY + u * 1.2)}L${r1(hx + u * 0.9)} ${r1(b.hipY + u * 1.6)}L${r1(hx + u * 0.6)} ${r1(b.shoulderY + u * 0.2)}Z`;
  return svg(defs([[0, '#080a1e'], [0.5, '#2a1a4a'], [1, '#8a3a3a']], '#c0a8ff'), [
    rect('url(#sky)'),
    path('M140 110V50l6 -10 6 10V110Z M156 110V64l5 -8 5 8V110Z M128 110V70l4 -6 4 6V110Z', '#1a1430'),
    path(cloud(40, 20, 30) + cloud(160, 16, 30), '#1a1430', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(150, 6, 146, 42, 4), 1, '#8ac8ff', '#ffffff'),
    ground(126, '#0c0818'),
    g('filter="url(#rim)"', [fig(b), path(coat, SIL)]),
    path(`M${r1(hx - u * 0.5)} ${r1(hy - u * 0.4)}h${r1(u)}v${r1(u * 0.14)}h${r1(-u)}Z`, '#e0c070'), circ(hx, hy - u * 0.33, 0.9, '#b070ff'),
    stroke(`M${r1(hx - u * 0.3)} ${r1(b.waistY)}h${r1(u * 0.6)}`, 1, '#e0c070'),
    orb(lx, ly - 5, 4, '#b070ff', 'orb'),
    path(blade(rx, ry + 1, 96, 14, 2), '#d8d0e0'), stroke(`M${r1(rx - 2.5)} ${r1(ry + 0.5)}h5`, 1.2, '#e0c070'),
    path([0.3, 0.6, 0.9].map((t) => flame(rx - 1.5 * t, ry + 2 + 13 * t, 2, 5 + t * 3, 0.8)).join(''), 'url(#fire)'),
    runes([[30, 60, 0.6], [56, 40, 0.5]], '#8ab8ff', '#e8f4ff'),
    specks(R, 30, 0, 0, 200, 100, '#c0a8ff', 0.3, 0.9, 0.7),
  ]);
}

/** UBR planeswalker 5: a crowned storm tyrant in a great cape on a ruined battlement, blue lightning from one raised fist and violet fire from the other. */
export function pubr5() {
  const R = rng(98503);
  const b = hero(100, 122, 86, { build: 1.25, stance: 1.0, armL: [1.0, -0.8, 1.6, -2.0], armR: [1.0, -0.6, 1.9, -1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#0a0614'], [0.5, '#3a1a3a'], [1, '#a04030']], '#ff9a70'), [
    rect('url(#sky)'),
    path(cloud(30, 24, 34) + cloud(170, 20, 36), '#1a0e20', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(lx, ly - 2, 10, 8, 7), 1.3, '#8ac8ff', '#ffffff'),
    pool('vf', rx + 2, ry - 4, 16, '#b060ff', 0.8), path(flames(R, 6, rx - 4, rx + 8, ry - 2, 8, 16, 3, 5), '#c070ff', 'opacity=".85"'),
    path('M-6 146V126H40v-6h8v6h20v-8h8v8H124v-6h8v6h20v-8h8v8H206V146Z', '#140a14'),
    g('filter="url(#rim)"', [path(cape(b, -1, 1.3, 0.5), SIL), fig(b), path(pauldrons(b, 0.7), SIL), path(crown(b, 5, 1.2), SIL)]),
    path(flames(R, 8, 20, 180, 140, 6, 14, 3, 6), 'url(#fire)', 'opacity=".8"'),
    specks(R, 30, 0, 20, 200, 130, '#ffb080', 0.3, 1, 0.8),
  ]);
}

/** UBR planeswalker 7: a horned demon-pact archmage in wide-sleeved robes raising a staff crowned with a burning skull, a vast fanged smoke demon looming behind him over a half-drowned city. */
export function pubr7() {
  const R = rng(98504);
  const b = hero(100, 124, 66, { build: 1.15, stance: 0.8, robe: 1, armL: [0.9, -0.8, 1.1, -2.0], armR: [1.0, 0.2, 1.8, -0.3] });
  const u = b.unit, sp = shaft(b.hands.L, -92, 20, 124 - b.hands.L[1]), [tx, ty] = sp.top, [rx, ry] = b.hands.R;
  const w = membraneWing(100, 44, 92, 30, -1), w2 = membraneWing(100, 44, 92, 30, 1);
  const sleeves = [[b.hands.L, -1], [b.hands.R, 1]].map(([[x, y], d]) => `M${r1(x)} ${r1(y + 2)}l${r1(d * 7)} ${r1(6)}l${r1(-d * 2)} ${r1(-8)}Z`).join('');
  return svg(defs([[0, '#060410'], [0.5, '#2a1440'], [1, '#6a2a3a']], '#c0a0ff'), [
    rect('url(#sky)'),
    g('opacity=".95"', [path(w.skin + w2.skin, '#3a1048'), path(smooth([[78, 60], [84, 26], [92, 14], [100, 10], [108, 14], [116, 26], [122, 60]]), '#2a0a30'), path(hornsOf({ unit: 10, head: [100, 18] }, 1.5), '#2a0a30')]),
    path('M88 14l8 5l-7 1Z M112 14l-8 5l7 1Z', '#ff3030'), pool('de', 100, 18, 14, '#ff3030', 0.5),
    path('M88 26Q100 44 112 26Q100 32 88 26Z', '#14020a'), path('M91 28l2 6l1 -5Z M109 28l-2 6l-1 -5Z M96 30l1 4l1 -4Z M104 30l-1 4l-1 -4Z', '#f0e0d0'),
    path('M-6 100H206V146H-6Z', '#0e1a3a'),
    path('M8 100V78h6v-8h6v30Z M30 100V86l5 -6 5 6V100Z M156 100V70h8v-8h6v38Z M178 100V84h10V100Z', '#1a2040'),
    stroke('M-6 104H206M0 110q20 -2 40 0M150 112q20 -2 40 0', 0.8, '#6a8ac0', 'opacity=".6"'),
    path('M8 104V110h6v-6Z M156 104v8h8v-8Z', '#1a2040', 'opacity=".4"'),
    g('filter="url(#rim)"', [path('M40 146L64 120H136L160 146Z', SIL), fig(b), path(sleeves, SIL), path(pauldrons(b, 0.5), SIL), path(cowl(b, 1), SIL), path(ramHorns(b), SIL), stroke(sp.d, 1.8), path(smooth([[tx - 4, ty - 2], [tx - 4, ty - 8], [tx, ty - 10], [tx + 4, ty - 8], [tx + 4, ty - 2], [tx + 2, ty + 1], [tx - 2, ty + 1]]), SIL)]),
    path(flames(R, 4, tx - 4, tx + 4, ty - 8, 6, 12, 2, 4), 'url(#fire)'),
    circ(tx - 1.5, ty - 5, 0.9, '#ffd070'), circ(tx + 1.5, ty - 5, 0.9, '#ffd070'),
    zap(bolt(rx, ry, 176, 100, 5, 6, 5), 1, '#8ac8ff', '#ffffff'),
    specks(R, 40, 0, 0, 200, 120, '#c080ff', 0.3, 1, 0.8),
  ]);
}

/** UBR planeswalker 8: a world-conquering dark emperor in a spiked crown on a black throne-peak, both arms raised as the sky burns and cracks with lightning above endless armies. */
export function pubr8() {
  const R = rng(98505);
  const b = hero(100, 98, 66, { build: 1.2, stance: 0.9, armL: [1.1, -0.9, 1.5, -2.3], armR: [1.1, -0.9, 1.5, -2.3] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#140410'], [0.4, '#5a1030'], [0.8, '#d0502a'], [1, '#ffb060']], '#ff9a70'), [
    rect('url(#sky)'),
    pool('rift', 100, 26, 70, '#ff7040', 0.6),
    zap(bolt(lx, ly, 20, 4, 11), 1.2, '#8ac8ff', '#ffffff'), zap(bolt(rx, ry, 180, 2, 12), 1.2, '#8ac8ff', '#ffffff'),
    zap(bolt(100, 0, 60, 40, 13, 5, 4), 0.8, '#b070ff', '#f0e0ff'), zap(bolt(100, 0, 150, 36, 14, 5, 4), 0.8, '#b070ff', '#f0e0ff'),
    g('filter="url(#rim)"', [
      path('M50 146L84 98H116L150 146Z', SIL),
      path(cape(b, 1, 1.4, 0.6), SIL), fig(b), path(pauldrons(b, 0.6), SIL), path(crown(b, 7, 1.4), SIL),
      army([[10, 130], [22, 134], [34, 130], [166, 130], [178, 134], [190, 130], [16, 142], [184, 142]], 10),
    ]),
    path(flames(R, 12, 0, 200, 146, 6, 16, 3, 6), 'url(#fire)', 'opacity=".75"'),
    specks(R, 50, 0, 0, 200, 140, '#ffb080', 0.3, 1.1, 0.9),
  ]);
}

/** URG planeswalker 5: a feathered elemental shaman on a jungle crag, a staff crackling with lightning in one hand and lava rising to the other, vines and sea spray swirling round her. */
export function purg5() {
  const R = rng(98506);
  const b = hero(96, 120, 80, { build: 0.95, stance: 1.0, armL: [1.0, -0.4, 1.7, -1.4], armR: [0.9, 0.3, 1.8, 0.0] });
  const u = b.unit, [hx, hy] = b.head, sp = shaft(b.hands.L, -98, 26, 44), [tx, ty] = sp.top, [rx, ry] = b.hands.R;
  const feathers = Array.from({ length: 5 }, (_, i) => { const a = -2.4 + i * 0.22; return taper([[hx, hy - u * 0.4, u * 0.3], [hx + Math.cos(a) * u * 2.2, hy - u * 0.4 + Math.sin(a) * u * 2.2, 0.4]]); }).join('');
  return svg(defs([[0, '#0e2a40'], [0.5, '#3a7a6a'], [1, '#e08a40']], '#ffd8a0'), [
    rect('url(#sky)'),
    path('M140 90L166 50L176 50L200 90Z', '#4a2a22'), path('M166 50Q171 46 176 50L174 54Q171 52 168 54Z', '#ff9030'),
    zap(bolt(tx, ty, 60, 4, 21), 1.2, '#8ac8ff', '#ffffff'),
    path('M-6 100Q60 96 120 102T206 98V146H-6Z', '#2a6a8a'),
    g('opacity=".85"', [oak(R, 20, 112, 34, '#1e4a1e'), oak(R, 180, 110, 36, '#1e4a1e')]),
    g('filter="url(#rim)"', [path('M50 146L70 120H130L150 146Z', SIL), fig(b), path(feathers, SIL), stroke(sp.d, 1.8)]),
    pool('lava', rx + 4, ry + 6, 14, '#ff7020', 0.8), stroke(`M${r1(rx + 4)} ${r1(ry + 2)}Q${r1(rx + 10)} ${r1(ry + 14)} ${r1(rx + 6)} 122`, 3, 'url(#fire)'),
    stroke(`M${r1(b.head[0] - u * 2)} 118Q${r1(b.head[0] - u * 3)} ${r1(b.shoulderY)} ${r1(b.head[0])} ${r1(b.shoulderY - u * 2.4)}`, 1.4, '#5ad040', 'fill="none"'),
    specks(R, 30, 0, 20, 200, 130, '#d8f8ff', 0.3, 1, 0.8),
  ]);
}

/** WBR planeswalker 4: a zealot inquisitor in a wide-brimmed hat and long coat, swinging a flaming censer on its chain and holding a sword low, gold light behind and violet smoke below. */
export function pwbr4() {
  const R = rng(98507);
  const b = hero(94, 124, 82, { build: 1.05, stance: 0.9, armL: [1.0, 0.0, 1.9, -0.6], armR: [0.6, 1.0, 1.2, 1.7] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const hat = `M${r1(hx - u * 2.0)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.75)} ${r1(hx + u * 2.0)} ${r1(hy - u * 0.3)}Q${r1(hx)} ${r1(hy - u * 0.15)} ${r1(hx - u * 2.0)} ${r1(hy - u * 0.3)}Z M${r1(hx - u * 0.6)} ${r1(hy - u * 0.5)}Q${r1(hx - u * 0.5)} ${r1(hy - u * 1.15)} ${r1(hx)} ${r1(hy - u * 1.15)}Q${r1(hx + u * 0.5)} ${r1(hy - u * 1.15)} ${r1(hx + u * 0.6)} ${r1(hy - u * 0.5)}Z`;
  const cx = lx - 16, cy = ly + 6;
  return svg(defs([[0, '#1a0a20'], [0.5, '#8a3a40'], [1, '#ffd080']], '#ffe0a0'), [
    rect('url(#sky)'), pool('sun', hx + 10, hy, 60, '#fff0c0', 0.7), rays(hx + 10, hy, 20, 110, 22, '#fff0c0', 1.5, 0.3),
    path(cloud(30, 130, 30) + cloud(170, 130, 30), '#5a2a6a', 'opacity=".7" filter="url(#smoke)"'),
    ground(124, '#180a14'),
    g('filter="url(#rim)"', [path(cape(b, 1, 1.1, 0.2), SIL), fig(b), path(hat, SIL), stroke(`M${r1(lx)} ${r1(ly)}L${r1(cx)} ${r1(cy - 4)}`, 0.7), path(`M${r1(cx - 4)} ${r1(cy - 4)}h8l-1 6q-3 3 -6 0Z`, SIL)]),
    path(blade(rx, ry, 70, 26, 2.4), '#e8e0d8'), stroke(`M${r1(rx - 4)} ${r1(ry + 1)}l8 -2`, 1.4, '#e0b050'),
    pool('cens', cx, cy, 14, '#ff8030', 0.85), path(flames(R, 4, cx - 3, cx + 3, cy - 3, 5, 10, 2, 3), 'url(#fire)'),
    specks(R, 40, 0, 20, 200, 130, '#ffc080', 0.3, 1, 0.9),
  ]);
}

/** WUB planeswalker 3: a hooded, masked spymistress on a moonlit rooftop holding up a sealed letter, a dagger hidden low, gold lamplight below and violet shadows around. */
export function pwub3() {
  const R = rng(98508);
  const b = hero(98, 118, 78, { build: 0.9, stance: 0.8, armL: [0.8, -0.2, 1.2, -1.2], armR: [0.5, 1.0, 1.1, 1.6] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#0a1030'], [0.5, '#2a2a6a'], [1, '#6a4a7a']], '#c8d8ff'), [
    rect('url(#sky)'), circ(150, 30, 12, '#e8eeff', 'filter="url(#soft)"'), pool('moon', 150, 30, 36, '#e8eeff', 0.5),
    specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.7),
    path('M-6 146V100h20l10 -10l10 10h14V96h18v50Z M150 146V92h14l8 -8l8 8h26V146Z', '#14183a'),
    ...[[20, 108], [38, 112], [160, 104], [184, 108]].map(([x, y]) => path(`M${x} ${y}h4v5h-4Z`, '#ffd070')),
    g('filter="url(#rim)"', [path('M40 146L52 118H146L158 146Z', SIL), path(cape(b, 1, 1.2, 0.5), SIL), fig(b), path(cowl(b, 1.2), SIL), path(blade(rx, ry, 120, 10, 1.6), SIL)]),
    path(`M${r1(lx - 5)} ${r1(ly - 7)}h10v7h-10Z`, '#f0e8d8'), circ(lx, ly - 3.5, 1.6, '#b050ff'),
    path(`M${r1(b.head[0] - u * 0.45)} ${r1(b.head[1] - u * 0.05)}h${r1(u * 0.9)}v${r1(u * 0.25)}h${r1(-u * 0.9)}Z`, '#a8c8ff'),
    specks(R, 16, 20, 60, 180, 130, '#b090ff', 0.3, 1, 0.7),
  ]);
}

/** WUB planeswalker 4: a cold lawlord in a tall crown and white robe, a gold scepter planted and a blue law-sigil burning in his raised hand, a violet-shadowed hall of pillars behind. */
export function pwub4() {
  const R = rng(98509);
  const b = hero(100, 126, 84, { build: 1.05, stance: 0.6, robe: 1, armL: [0.6, 0.6, 1.0, 1.4], armR: [0.9, -0.6, 1.3, -1.8] });
  const u = b.unit, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, sp = shaft(b.hands.L, -90, 30, 30), [tx, ty] = sp.top;
  return svg(defs([[0, '#140e2a'], [0.5, '#3a3a6a'], [1, '#c8b890']], '#e8f0ff'), [
    rect('url(#sky)'),
    ...[20, 46, 154, 180].map((x) => path(`M${x - 6} 126V20h12V126Z`, '#2a2448')),
    path('M-6 20H206V14H-6Z', '#2a2448'),
    pool('sig', rx, ry - 6, 24, '#8ac8ff', 0.8), `<g filter="url(#glow)">${glyph(rx, ry - 6, 8, '#bfe4ff', 8)}</g>`, glyph(rx, ry - 6, 8, '#ffffff', 8),
    ground(126, '#100c20'),
    g('filter="url(#rim)"', [fig(b), path(crown(b, 5, 1.1), SIL), stroke(sp.d, 2)]),
    circ(tx, ty, 3, '#ffd060'), pool('sc', tx, ty, 10, '#ffd060', 0.7),
    path(cloud(40, 130, 26) + cloud(160, 130, 26), '#6a4a9a', 'opacity=".5" filter="url(#smoke)"'),
    specks(R, 20, 0, 0, 200, 120, '#c8d8ff', 0.3, 0.9, 0.7),
  ]);
}

/** WUG planeswalker 4: a calm harmony sage in a flowing robe standing in a lotus pool, palms open, gold, blue and green motes circling her in a slow ring. */
export function pwug4() {
  const R = rng(98510);
  const b = hero(100, 120, 78, { build: 0.95, stance: 0.5, robe: 1, armL: [1.0, 0.2, 1.8, -0.2], armR: [1.0, 0.2, 1.8, -0.2] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  return svg(defs([[0, '#4a90c8'], [0.5, '#b8e0d8'], [1, '#fff0c8']], '#fff4d0'), [
    rect('url(#sky)'), pool('sun', 100, 40, 50, '#fff8d8', 0.9),
    g('opacity=".8"', [oak(R, 20, 110, 40, '#3a7a3a'), oak(R, 180, 110, 44, '#3a7a3a')]),
    path('M-6 112H206V146H-6Z', '#4aa8b8'),
    `<ellipse cx="100" cy="70" rx="46" ry="12" fill="none" stroke="#fff4c0" stroke-width=".8" opacity=".7"/>`,
    g('filter="url(#rim)"', [fig(b), path(cowl(b, 0.3), SIL)]),
    ...[[56, 72, '#ffe080'], [76, 60, '#60b8ff'], [124, 60, '#60d070'], [144, 72, '#ffe080'], [100, 82, '#60b8ff']].map(([x, y, c], i) => orb(x, y, 2.4, c, `o${i}`)),
    ...[[40, 124], [80, 128], [130, 126], [168, 124]].map(([x, y]) => path(`M${x - 6} ${y}Q${x} ${y - 6} ${x + 6} ${y}Q${x} ${y + 2} ${x - 6} ${y}Z`, '#f0a8c8')),
    specks(R, 24, 0, 20, 200, 120, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** WUG planeswalker 6: a sky-grove guardian with an antlered helm standing on a floating island, a living-wood staff raised, other islands with trees and waterfalls drifting round her. */
export function pwug6() {
  const R = rng(98511);
  const b = hero(100, 100, 66, { build: 1.0, stance: 0.8, armL: [0.8, -0.6, 1.0, -1.9], armR: [1.0, 0.0, 1.8, -0.4] });
  const u = b.unit, [hx, hy] = b.head, sp = shaft(b.hands.L, -94, 20, 40), [tx, ty] = sp.top;
  const antlers = [-1, 1].map((d) => stroke(`M${r1(hx + d * u * 0.4)} ${r1(hy - u * 0.5)}L${r1(hx + d * u * 1.2)} ${r1(hy - u * 1.6)}L${r1(hx + d * u * 1.0)} ${r1(hy - u * 2.4)}M${r1(hx + d * u * 1.2)} ${r1(hy - u * 1.6)}L${r1(hx + d * u * 1.9)} ${r1(hy - u * 2.0)}`, u * 0.22)).join('');
  return svg(defs([[0, '#2a6ab8'], [0.5, '#8ac8e8'], [1, '#f8f0d0']], '#fff4d0'), [
    rect('url(#sky)'), pool('sun', 150, 30, 40, '#fff8d8', 0.9),
    path(cloud(40, 126, 30) + cloud(130, 130, 40) + cloud(190, 124, 24), '#ffffff', 'opacity=".9" filter="url(#soft)"'),
    isle(30, 60, 30, '#3a5a3a'), oak(R, 30, 58, 18, '#2a5a2a'), path('M34 64h2v22h-2Z', '#e8faff', 'opacity=".8"'),
    isle(170, 80, 26, '#3a5a3a'), oak(R, 170, 78, 14, '#2a5a2a'),
    g('filter="url(#rim)"', [path('M60 100H140L120 118L104 130L96 130L80 116Z', SIL), oak(R, 128, 100, 22, SIL), fig(b), path(cowl(b, 0.4), SIL), antlers, stroke(sp.d, 1.8)]),
    pool('tip', tx, ty, 12, '#a8ff80', 0.8), circ(tx, ty, 2, '#e8ffd0'),
    path('M96 130h3v12h-3Z', '#e8faff', 'opacity=".7"'),
    specks(R, 24, 0, 0, 200, 120, '#ffffff', 0.3, 0.9, 0.7), specks(R, 16, 60, 40, 140, 110, '#a8ff80', 0.3, 0.9, 0.8),
  ]);
}

/** WUR planeswalker 4: a mage-knight in a crested helm and kite shield, a longsword in his raised hand blazing with blue runes and fire along its edge. */
export function pwur4() {
  const R = rng(98512);
  const b = hero(96, 124, 84, { build: 1.15, stance: 1.0, armL: [1.0, 0.4, 1.7, 0.6], armR: [0.8, -0.9, 1.0, -2.1] });
  const u = b.unit, [hx, hy] = b.head, [lx, ly] = b.hands.L, [rx, ry] = b.hands.R;
  const shield = `M${r1(lx - 9)} ${r1(ly - 12)}Q${r1(lx)} ${r1(ly - 15)} ${r1(lx + 9)} ${r1(ly - 12)}L${r1(lx + 8)} ${r1(ly + 4)}Q${r1(lx + 4)} ${r1(ly + 13)} ${r1(lx)} ${r1(ly + 19)}Q${r1(lx - 4)} ${r1(ly + 13)} ${r1(lx - 8)} ${r1(ly + 4)}Z`;
  const plumeD = Array.from({ length: 6 }, (_, i) => `M${r1(hx)} ${r1(hy - u * 0.8)}Q${r1(hx - u * (0.4 + i * 0.3))} ${r1(hy - u * 1.9)} ${r1(hx - u * (0.9 + i * 0.35))} ${r1(hy - u * (1.2 - i * 0.12))}`).join('');
  const plume = smooth([[hx - u * 0.1, hy - u * 0.8], [hx - u * 0.3, hy - u * 1.6], [hx - u * 1.2, hy - u * 1.9], [hx - u * 2.0, hy - u * 1.3, 0], [hx - u * 1.0, hy - u * 1.4], [hx - u * 0.5, hy - u * 0.7]]);
  const crest = smooth([[hx - u * 0.1, hy - u * 0.7], [hx + u * 0.6, hy - u * 1.5], [hx + u * 1.4, hy - u * 1.4, 0], [hx + u * 0.6, hy - u * 0.8]]);
  return svg(defs([[0, '#1a2a5a'], [0.5, '#6a7ab0'], [1, '#ffc080']], '#fff0d0'), [
    rect('url(#sky)'), pool('sun', 60, 100, 50, '#ffd890', 0.7),
    peaks(R, 110, 20, 40, 5, '#3a3a6a'),
    ground(124, '#141838'),
    g('filter="url(#rim)"', [path(cape(b, -1, 0.6, 0.3), SIL), fig(b), path(pauldrons(b, 0.6), SIL), path(helmOf(b), SIL), stroke(plumeD, 1.4)]),
    path(shield, '#2a3050', 'stroke="#ffd060" stroke-width="1.2"'), stroke(`M${r1(lx)} ${r1(ly - 12)}V${r1(ly + 16)}M${r1(lx - 7)} ${r1(ly - 4)}H${r1(lx + 7)}`, 1.4, '#ffd060'),
    stroke(`M${r1(rx + 1)} ${r1(ry - 4)}L${r1(rx + 9)} ${r1(ry - 28)}`, 4, '#8ac8ff', 'opacity=".55" filter="url(#glow)"'), path(blade(rx, ry, -72, 28, 3), '#e8f4ff'),
    path([0.25, 0.45, 0.65, 0.85].map((t) => { const a = (-72 * Math.PI) / 180; return flame(rx + Math.cos(a) * 28 * t + 1.6, ry + Math.sin(a) * 28 * t + 1, 2.2, 5 + t * 3, 1.2); }).join(''), 'url(#fire)', 'opacity=".9"'),
    runes([[150, 50, 0.6], [170, 80, 0.55], [30, 50, 0.5]], '#8ab8ff', '#e8f4ff'),
    specks(R, 30, 0, 20, 200, 130, '#ffd0a0', 0.3, 1, 0.8),
  ]);
}

/* ------------------------------------------------------------------ four and five colors */

/** WUBR planeswalker 5: a masked archon floating in a ring of blades, four chains of gold, blue, violet and red light binding a storm of chaos around her. */
export function pwubr5() {
  const R = rng(98513);
  const b = hero(100, 112, 70, { build: 1.0, stance: 0.4, robe: 1, armL: [1.2, -0.3, 2.2, -0.6], armR: [1.2, -0.3, 2.2, -0.6] });
  const [lx, ly] = b.hands.L, [rx, ry] = b.hands.R, [hx, hy] = b.head;
  const halo = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return path(blade(hx + Math.cos(a) * 14, hy + Math.sin(a) * 14, (a * 180) / Math.PI, 8, 1.4), '#e8e0c0'); }).join('');
  return svg(defs([[0, '#140a24'], [0.5, '#4a2a5a'], [1, '#a05040']], '#fff0d0'), [
    rect('url(#sky)'), vortex(100, 60, 70, '#ff7a50', 6, 1.2), vortex(100, 60, 50, '#8a60ff', 5, 1),
    chainLine(lx, ly, 6, 20, '#ffe080'), chainLine(rx, ry, 194, 20, '#80c0ff'), chainLine(lx, ly + 2, 10, 130, '#b080ff'), chainLine(rx, ry + 2, 190, 130, '#ff7050'),
    g('filter="url(#glow)" opacity=".6"', [halo]), halo,
    g('filter="url(#rim)"', [fig(b), path(cowl(b, 0.6), SIL)]),
    path(`M${r1(hx - 3)} ${r1(hy - 1)}h6v2h-6Z`, '#fff0c0'),
    specks(R, 40, 0, 0, 200, 140, '#ffd0a0', 0.3, 1, 0.8),
  ]);
}

/** Five-color planeswalker 5: a walker of all worlds with arms flung wide on a mountaintop, five orbs of gold, blue, violet, red and green circling her under a sky split into five lights. */
export function pwubrg5() {
  const R = rng(98514);
  const b = hero(100, 118, 78, { build: 1.0, stance: 0.9, armL: [1.2, -0.5, 2.3, -1.0], armR: [1.2, -0.5, 2.3, -1.0] });
  const [hx, hy] = b.head;
  const cols = ['#ffe080', '#60a8ff', '#a070e0', '#ff6040', '#50d060'];
  return svg([...defs([[0, '#1a1a3a'], [0.5, '#5a4a7a'], [1, '#d8b890']], '#ffffff'), lin('band', cols.map((c, i) => [i / 4, c]), 1, 0)], [
    rect('url(#sky)'), path('M-6 -2H206V90H-6Z', 'url(#band)', 'opacity=".35"'),
    ...cols.map((c, i) => beam(100, hy, 20 + i * 40, -2, 3, 18, c, 0.3)),
    g('filter="url(#rim)"', [path('M30 146L80 118H120L170 146Z', SIL), path(cape(b, 1, 1.2, 0.5), SIL), fig(b), path(cowl(b, 0.6), SIL)]),
    ...cols.map((c, i) => { const a = -Math.PI / 2 + ((i - 2) * Math.PI) / 3.2; return orb(hx + Math.cos(a) * 34, hy + 16 + Math.sin(a) * 30, 3.4, c, `f${i}`); }),
    specks(R, 40, 0, 0, 200, 120, '#ffffff', 0.3, 0.9, 0.8),
  ]);
}
