// Lands, one color and colorless: calm landscapes framed by dark rim-lit foreground shapes.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, peaks, pine, oak, grass, specks, moon, rimFilter, smooth, blobPath } from './kit.mjs';
import { pool, stroke, beam, rays } from './spellkit.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad, flames } from './pairs2.mjs';

const SIL = '#0b0a0c';
const base = (sky, rim) => [lin('sky', sky), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('haze', 5), fireGrad()];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
/** A bare dead tree: trunk with forked branches, standing at (x, y). */
const deadTree = (x, y, h, lean = 0) => {
  const t = (x0, y0, x1, y1, w0, w1) => {
    const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a);
    return `M${r1(x0 + nx * w0)} ${r1(y0 + ny * w0)}L${r1(x1 + nx * w1)} ${r1(y1 + ny * w1)}L${r1(x1 - nx * w1)} ${r1(y1 - ny * w1)}L${r1(x0 - nx * w0)} ${r1(y0 - ny * w0)}Z`;
  };
  const top = [x + lean, y - h];
  return t(x, y, top[0], top[1], h * 0.06, h * 0.02) +
    t(x + lean * 0.4, y - h * 0.45, x - h * 0.35, y - h * 0.8, h * 0.03, h * 0.008) +
    t(x + lean * 0.6, y - h * 0.62, x + h * 0.38, y - h * 0.92, h * 0.025, h * 0.006) +
    t(x - h * 0.2, y - h * 0.65, x - h * 0.28, y - h * 0.95, h * 0.012, h * 0.005) +
    t(x + lean * 0.85, y - h * 0.85, x + lean + h * 0.15, y - h * 1.08, h * 0.015, h * 0.005);
};

/** Colorless land: a ring of ancient standing stones on a grey moor, silver mist and a pale sky. */
export function lc() {
  const R = rng(91001);
  const stone = (x, y, w, h, tilt) => path(`M${r1(x - w / 2)} ${y}L${r1(x - w * 0.42 + tilt)} ${r1(y - h)}Q${r1(x + tilt)} ${r1(y - h - w * 0.25)} ${r1(x + w * 0.42 + tilt)} ${r1(y - h)}L${r1(x + w / 2)} ${y}Z`, SIL);
  return svg(base([[0, '#3a4150'], [0.5, '#9aa4b4'], [1, '#d8dce4']], '#e8eef8'), [
    rect('url(#sky)'),
    pool('sun', 120, 52, 50, '#f4f6fb', 0.7),
    circ(120, 52, 9, '#f8f9fc'),
    ridge(R, 86, 4, 6, '#8c95a6'),
    ridge(R, 94, 3, 7, '#6e7787'),
    path(cloud(40, 92, 22) + cloud(160, 96, 26) + cloud(100, 100, 18), '#e6eaf2', 'opacity=".55" filter="url(#haze)"'),
    ridge(R, 104, 2, 8, '#4e5563'),
    g('filter="url(#rim)"', [
      stone(56, 112, 10, 28, -1), stone(86, 108, 10, 26, 0), stone(114, 108, 10, 26, 0), stone(146, 112, 10, 30, 1),
      path('M78 84Q100 80 122 84V90Q100 87 78 90Z', SIL), stone(70, 109, 6, 14, -1), stone(130, 109, 6, 12, 1),
      stone(22, 132, 18, 50, -2), stone(178, 134, 20, 56, 2),
      ground(126, SIL),
    ]),
    grass(R, 124, 138, 40, SIL, 3, 8),
    specks(R, 24, 40, 70, 170, 110, '#ffffff', 0.3, 0.8, 0.6),
  ]);
}

/** White land: golden plains of tall grass rolling to the horizon under a radiant sun. */
export function lw() {
  const R = rng(91002);
  return svg(base([[0, '#f2c86a'], [0.45, '#fde9b8'], [1, '#fff8e6']], '#fff2c0'), [
    rect('url(#sky)'),
    pool('sun', 100, 74, 80, '#fffbe8', 0.9),
    rays(100, 74, 14, 120, 24, '#fff6d0', 3, 0.35),
    circ(100, 74, 12, '#fffdf4'),
    path(cloud(30, 40, 22) + cloud(170, 34, 26), '#ffffff', 'opacity=".75" filter="url(#soft)"'),
    ridge(R, 86, 2, 5, '#e8c878'),
    ridge(R, 96, 3, 6, '#d8b05a'),
    ridge(R, 108, 3, 6, '#b8903e'),
    g('filter="url(#rim)"', [
      oak(R, 168, 124, 46, SIL),
      ground(124, SIL),
      grass(R, 118, 130, 70, SIL, 8, 20),
      grass(R, 128, 140, 50, SIL, 12, 26),
    ]),
    specks(R, 30, 0, 60, 200, 120, '#fffbe0', 0.3, 1, 0.8),
  ]);
}

/** Blue land: an island of sea cliffs around a blue lagoon under a clear sky, gulls in the wind. */
export function lu() {
  const R = rng(91003);
  return svg(base([[0, '#2a6fb8'], [0.5, '#7cc0ec'], [1, '#d8f0fc']], '#d8f2ff'), [
    rect('url(#sky)'),
    path(cloud(50, 34, 24) + cloud(150, 26, 20), '#ffffff', 'opacity=".85" filter="url(#soft)"'),
    path('M-6 84Q40 80 100 84T206 82V146H-6Z', '#1e6aa8'),
    path('M60 84Q78 70 96 72Q120 64 140 76Q150 82 146 86H58Z', '#3e6a74'),
    path('M70 84Q86 76 100 78Q118 72 132 80L136 86H66Z', '#5a8a6c'),
    path('M-6 96Q60 92 100 98T206 94V146H-6Z', '#2a86c4'),
    path('M40 110Q100 100 160 112Q120 122 60 118Z', '#6cd6e8', 'opacity=".8"'),
    stroke('M10 104q20 -3 40 0M120 120q20 -3 40 0M150 102q15 -2 30 0', 0.8, '#e8faff', 'opacity=".7"'),
    g('filter="url(#rim)"', [
      path('M-6 146V60Q6 52 18 58L30 72Q40 74 44 92L52 116Q48 132 40 146Z', SIL),
      path('M206 146V70Q194 62 184 70L172 84Q160 92 162 108L154 128Q158 140 164 146Z', SIL),
      pine(14, 60, 18, SIL), pine(24, 66, 14, SIL), pine(190, 72, 16, SIL),
    ]),
    stroke('M70 40q4 -3 8 0q4 -3 8 0M110 30q3 -2 6 0q3 -2 6 0M90 52q3 -2 6 0q3 -2 6 0', 1, '#1a3a5a'),
    specks(R, 16, 50, 96, 160, 130, '#ffffff', 0.4, 1, 0.8),
  ]);
}

/** Black land: a misty violet swamp of dead trees and still black water under a pale moon. */
export function lb() {
  const R = rng(91004);
  return svg(base([[0, '#140a22'], [0.55, '#4a2a6a'], [1, '#8a6aa8']], '#c8a8f0'), [
    rect('url(#sky)'),
    moon(130, 40, 13, '#e8dcf8', 2.5),
    specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.7),
    g('opacity=".55"', [deadTree(40, 100, 40, 2), deadTree(160, 100, 36, -2), deadTree(100, 96, 26, 1)].map((d) => path(d, '#2a1840'))),
    path('M-6 98H206V146H-6Z', '#1a0e2a'),
    path(cloud(30, 100, 26) + cloud(110, 104, 30) + cloud(180, 98, 24), '#b89ad8', 'opacity=".35" filter="url(#haze)"'),
    path('M100 102 h30 v2 h-30Z M118 108h20v1.4h-20Z', '#e8dcf8', 'opacity=".35"'),
    path('M120 100Q130 99 140 100L138 118Q130 120 122 118Z', '#e8dcf8', 'opacity=".12" filter="url(#soft)"'),
    g('filter="url(#rim)"', [
      path(deadTree(22, 140, 92, 4), SIL),
      path(deadTree(178, 140, 80, -5), SIL),
      path('M-6 146V128Q30 120 60 130Q80 136 76 146Z', SIL),
      path('M206 146V126Q176 122 150 132Q138 138 142 146Z', SIL),
      path('M84 140q4 -12 6 -20M90 140q-2 -10 -6 -16M96 140q2 -9 6 -14', 'none', `stroke="${SIL}" stroke-width="1.6"`),
    ]),
    specks(R, 14, 40, 90, 170, 130, '#c8f0a0', 0.4, 1, 0.8),
  ]);
}

/** Red land: two jagged red mountains with rivers of lava running down their slopes into a glowing pool, under a burning sunset. */
export function lr() {
  const R = rng(91005);
  const lava = (d) => stroke(d, 6, '#ff5a10', 'opacity=".7" filter="url(#soft)"') + stroke(d, 3, '#ff9a20') + stroke(d, 1.2, '#fff0a0');
  return svg(base([[0, '#3a0a10'], [0.5, '#c0381a'], [1, '#ffb050']], '#ffb070'), [
    rect('url(#sky)'),
    pool('sun', 100, 88, 70, '#ffd080', 0.7),
    path(cloud(40, 30, 24) + cloud(160, 24, 30), '#5a1a14', 'opacity=".7" filter="url(#soft)"'),
    path('M-6 112L28 66L40 74L56 44L70 60L104 112Z', '#7a2418'), path('M70 112L112 52L124 62L140 30L156 50L206 112Z', '#6a1c14'),
    path('M56 44L62 52L52 62L44 76L50 50Z M140 30L148 42L136 56L128 72L134 44Z', '#a0402a', 'opacity=".6"'),
    lava('M56 46Q52 62 58 74Q50 88 54 108'), lava('M140 32Q134 50 142 62Q130 80 136 108'), lava('M140 34Q150 54 160 70Q170 90 168 108'),
    pool('c1', 56, 46, 10, '#ffd070', 0.9), pool('c2', 140, 32, 12, '#ffd070', 0.9),
    g('filter="url(#rim)"', [
      path('M-6 146V96L14 88L22 96L34 92L44 110L50 146Z', SIL),
      path('M206 146V92L192 84L182 96L168 100L160 118L156 146Z', SIL),
      ground(128, SIL),
    ]),
    path('M40 130Q100 110 160 130Q100 140 40 130Z', '#ff5a10', 'opacity=".85"'), path('M60 130Q100 118 140 130Q100 136 60 130Z', '#ffd040'),
    specks(R, 40, 20, 40, 180, 130, '#ffd080', 0.3, 1.1, 0.9),
  ]);
}

/** Green land: a deep old forest, sunlight falling in shafts between huge trunks onto ferns and moss. */
export function lg() {
  const R = rng(91006);
  const trunk = (x, w, lean) => path(`M${r1(x - w)} 146L${r1(x - w * 0.6 + lean)} -4H${r1(x + w * 0.6 + lean)}L${r1(x + w)} 146Z`, SIL);
  return svg([...base([[0, '#0e2a18'], [0.5, '#2e7a3a'], [1, '#a8d86a']], '#d0ff9a'), lin('shaft', [[0, '#fff8c0', 0.55], [1, '#fff8c0', 0]])], [
    rect('url(#sky)'),
    g('opacity=".5"', [pine(30, 100, 70, '#1a4a26'), pine(70, 96, 60, '#1a4a26'), pine(130, 98, 66, '#1a4a26'), pine(170, 100, 72, '#1a4a26')]),
    path('M74 -2h14l40 148h-24Z', 'url(#shaft)'),
    path('M110 -2h8l30 148h-16Z', 'url(#shaft)'),
    path('M40 -2h6l26 148h-12Z', 'url(#shaft)', 'opacity=".6"'),
    ridge(R, 112, 3, 6, '#2a5a22'),
    g('filter="url(#rim)"', [
      trunk(14, 12, 2), trunk(186, 14, -3), trunk(150, 6, 1),
      path('M-6 146V128Q40 120 100 126T206 124V146Z', SIL),
      ...[[20, 128, 22, -1.1], [180, 126, 24, -2.1], [60, 130, 16, -1.4], [130, 132, 18, -1.8]].map(([x, y, L, a]) =>
        path(Array.from({ length: 7 }, (_, i) => { const t = a + (i - 3) * 0.28; return `M${x} ${y}Q${r1(x + Math.cos(t) * L * 0.6)} ${r1(y + Math.sin(t) * L * 0.6 - 4)} ${r1(x + Math.cos(t) * L)} ${r1(y + Math.sin(t) * L)}`; }).join(''), 'none', `stroke="${SIL}" stroke-width="2.2"`)),
    ]),
    specks(R, 30, 20, 40, 180, 120, '#f8ffb0', 0.3, 1, 0.9),
  ]);
}

/** White-blue land: sunlit white sea cliffs over a bright blue bay, a lighthouse on the headland. */
export function lwu() {
  const R = rng(91011);
  return svg(base([[0, '#f6d890'], [0.45, '#bfe2f6'], [1, '#e8f6ff']], '#fff4d0'), [
    rect('url(#sky)'),
    pool('sun', 150, 40, 50, '#fff6d0', 0.9), circ(150, 40, 10, '#fffdf2'),
    rays(150, 40, 12, 70, 16, '#fff2c0', 2, 0.3),
    path(cloud(40, 36, 20) + cloud(90, 26, 14), '#ffffff', 'opacity=".85" filter="url(#soft)"'),
    path('M-6 90Q60 86 120 90T206 88V146H-6Z', '#3a8ed0'),
    path('M-6 104Q80 98 140 106T206 102V146H-6Z', '#5ab0e4'),
    stroke('M20 98q14 -2 28 0M120 112q16 -2 32 0M60 122q14 -2 28 0', 0.8, '#ffffff', 'opacity=".8"'),
    path('M120 90L132 66L150 60L176 64L206 58V96Q170 94 150 98Z', '#f0ecdc'),
    path('M132 66L150 60L176 64L206 58V64L176 70L150 66L136 72Z', '#7ab060'),
    g('filter="url(#rim)"', [
      path('M182 62h8l-1 -26h-6Z M180 36h12l-6 -6Z', SIL),
      path('M-6 146V70Q14 64 30 74L42 96Q50 112 46 146Z', SIL),
      pine(10, 68, 14, SIL), pine(22, 70, 10, SIL),
    ]),
    circ(186, 40, 3, '#fff6c0'), pool('lh', 186, 40, 14, '#fff6c0', 0.6),
    stroke('M70 50q4 -3 8 0q4 -3 8 0M96 60q3 -2 6 0q3 -2 6 0', 1, '#5a7a9a'),
    specks(R, 20, 50, 94, 200, 136, '#ffffff', 0.4, 1, 0.8),
  ]);
}

/** Blue-black land: a drowned sunken ruin, broken pillars standing in a dark lagoon under a cold moon and violet mist. */
export function lub() {
  const R = rng(91012);
  const pillar = (x, y, h, w, broken) => path(`M${x - w / 2} ${y}V${y - h}${broken ? `l${w * 0.3} -3l${w * 0.25} 4l${w * 0.45} -2` : `h${w}`}V${y}Z`, SIL);
  return svg(base([[0, '#0a1430'], [0.55, '#2a3c78'], [1, '#6a5aa0']], '#a8c8ff'), [
    rect('url(#sky)'),
    moon(60, 36, 11, '#dce8ff', 2.6),
    specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.7),
    path('M-6 92H206V146H-6Z', '#0c1838'),
    path('M50 94q10 -1 20 0v1.5h-20Z M54 100h12v1.2h-12Z', '#dce8ff', 'opacity=".5"'),
    path(cloud(40, 96, 24) + cloud(150, 92, 30), '#9a7ad0', 'opacity=".35" filter="url(#haze)"'),
    g('opacity=".6"', [pillar(130, 94, 30, 6, true), pillar(146, 94, 24, 6, false), path('M124 66h28v-4h-28Z', '#1a2448')].map((s) => s.replace(SIL, '#1a2448'))),
    g('filter="url(#rim)"', [
      pillar(30, 126, 70, 10, true), pillar(56, 120, 44, 9, false), path('M22 76h42v-5h-42Z', SIL),
      pillar(170, 130, 60, 12, true), pillar(190, 128, 30, 8, true),
      path('M-6 146V128Q40 124 80 132T140 130T206 132V146Z', SIL),
    ]),
    path('M60 132q20 -3 40 0M110 138q16 -2 32 0', 'none', 'stroke="#8ab8ff" stroke-width=".8" opacity=".6"'),
    specks(R, 16, 20, 80, 190, 130, '#b89aff', 0.4, 1.1, 0.8),
  ]);
}

/** Black-red land: a scorched wasteland of black rock and ash, lava cracks glowing under a red-violet sky. */
export function lbr() {
  const R = rng(91013);
  return svg(base([[0, '#1a0618'], [0.5, '#6a1430'], [1, '#d0502a']], '#ff8a60'), [
    rect('url(#sky)'),
    moon(140, 44, 12, '#ff7050', 2),
    path(cloud(40, 30, 26) + cloud(110, 22, 22), '#2a0a1a', 'opacity=".8" filter="url(#soft)"'),
    peaks(R, 100, 14, 30, 7, '#3a0c1a'),
    path('M-6 100H206V146H-6Z', '#1a0810'),
    stroke('M20 112L40 108L56 116L80 110L100 118L126 112L150 120L180 114L206 118', 1.6, '#ff5a1a', 'filter="url(#soft)"'),
    stroke('M20 112L40 108L56 116L80 110L100 118L126 112L150 120L180 114L206 118M56 116L60 128M126 112L120 126', 0.8, '#ffc050'),
    g('filter="url(#rim)"', [
      path(deadTree(30, 140, 66, 3), SIL),
      path('M-6 146V126Q30 120 60 128L74 146Z', SIL),
      path('M206 146V112L190 104L178 116L164 120L150 146Z', SIL),
      path('M120 146l6 -14 4 8 5 -12 4 18Z', SIL),
    ]),
    specks(R, 40, 0, 30, 200, 130, '#ffb070', 0.3, 1, 0.9),
    specks(R, 20, 0, 60, 200, 140, '#c080ff', 0.3, 0.8, 0.6),
  ]);
}

/** Red-green land: a jungle valley beneath a smoking volcano, lava glowing through the trees. */
export function lrg() {
  const R = rng(91014);
  return svg(base([[0, '#3a1808'], [0.5, '#c05a20'], [1, '#e8c060']], '#ffd080'), [
    rect('url(#sky)'),
    path('M60 90L92 40L106 40L140 90Z', '#5a2418'),
    path('M92 40Q99 36 106 40L102 46Q99 44 96 46Z', '#ffb040'),
    path(cloud(100, 26, 20) + cloud(118, 14, 16) + cloud(84, 16, 14), '#4a2a22', 'opacity=".75" filter="url(#soft)"'),
    stroke('M100 44Q96 60 102 72Q98 82 100 90', 1.6, '#ff8030', 'filter="url(#soft)"'),
    stroke('M100 44Q96 60 102 72Q98 82 100 90', 0.8, '#ffe080'),
    ridge(R, 96, 3, 6, '#2e5a22'),
    g('opacity=".8"', [...[20, 44, 150, 176].map((x) => oak(R, x, 108, 30, '#1e4418'))]),
    ridge(R, 110, 3, 8, '#1e3a16'),
    g('filter="url(#rim)"', [
      path(Array.from({ length: 6 }, (_, i) => { const t = -2.6 + i * 0.32; return `M14 146Q${r1(14 + Math.cos(t) * 20)} ${r1(110 + Math.sin(t) * 26)} ${r1(14 + Math.cos(t) * 40)} ${r1(118 + Math.sin(t) * 30)}`; }).join(''), 'none', `stroke="${SIL}" stroke-width="3"`),
      path('M10 146L14 100L18 146Z', SIL),
      path('M186 146L182 96L178 146Z', SIL),
      path(Array.from({ length: 6 }, (_, i) => { const t = -0.5 - i * 0.34; return `M182 98Q${r1(182 + Math.cos(t) * 18)} ${r1(98 + Math.sin(t) * 18)} ${r1(182 + Math.cos(t) * 34)} ${r1(108 + Math.sin(t) * 22)}`; }).join(''), 'none', `stroke="${SIL}" stroke-width="3"`),
      path('M-6 146V128Q60 122 100 130T206 126V146Z', SIL),
    ]),
    path('M70 146Q90 134 110 136Q126 138 140 146Z', '#ff6a10', 'opacity=".75"'),
    specks(R, 30, 20, 40, 180, 130, '#ffd080', 0.3, 1, 0.9),
  ]);
}

/** Green-white land: a sunlit meadow of flowers before a sacred grove, golden light on the grass. */
export function lwg() {
  const R = rng(91015);
  return svg(base([[0, '#f8d880'], [0.45, '#e8f0b0'], [1, '#c8e890']], '#fff4c0'), [
    rect('url(#sky)'),
    pool('sun', 100, 50, 70, '#fffae0', 0.9), circ(100, 50, 10, '#fffef4'),
    rays(100, 50, 12, 100, 20, '#fff6d0', 2.5, 0.3),
    ridge(R, 88, 3, 5, '#9ac070'),
    g('opacity=".85"', [oak(R, 60, 100, 36, '#3a6a2a'), oak(R, 86, 98, 30, '#3a6a2a'), oak(R, 120, 100, 34, '#3a6a2a'), oak(R, 148, 102, 30, '#3a6a2a')]),
    ridge(R, 104, 3, 6, '#7aa84a'),
    specks(R, 70, 0, 106, 200, 128, '#fff8a0', 0.6, 1.4, 0.95),
    specks(R, 40, 0, 106, 200, 128, '#ffffff', 0.5, 1.2, 0.9),
    g('filter="url(#rim)"', [
      oak(R, 18, 132, 70, SIL), oak(R, 188, 134, 60, SIL),
      ground(130, SIL),
      grass(R, 124, 136, 60, SIL, 6, 14),
    ]),
    specks(R, 20, 30, 40, 170, 110, '#fffbe0', 0.3, 1, 0.8),
  ]);
}

/** White-black land: an old cathedral graveyard at dusk, gold light in the windows, violet mist over the graves. */
export function lwb() {
  const R = rng(91016);
  const grave = (x, y, s) => path(`M${x - 3 * s} ${y}V${y - 6 * s}Q${x} ${y - 10 * s} ${x + 3 * s} ${y - 6 * s}V${y}Z`, SIL);
  const cross = (x, y, s) => path(`M${x - 0.8 * s} ${y}V${y - 6 * s}H${x - 3 * s}V${y - 7.6 * s}H${x - 0.8 * s}V${y - 10 * s}H${x + 0.8 * s}V${y - 7.6 * s}H${x + 3 * s}V${y - 6 * s}H${x + 0.8 * s}V${y}Z`, SIL);
  return svg(base([[0, '#2a1a40'], [0.5, '#8a5a8a'], [1, '#f0c080']], '#ffe0a0'), [
    rect('url(#sky)'),
    pool('dusk', 100, 104, 80, '#ffd080', 0.6),
    g('filter="url(#rim)"', [
      path('M70 130V70L84 56V40L88 30L92 40V56L106 70V62L118 50L130 62V130Z', SIL), path('M60 132Q100 112 140 132Z', SIL),
    ]),
    path('M80 76h4v10h-4ZM96 76h4v10h-4ZM114 70a4 4 0 0 1 8 0v10h-8Z M86 50h4v6h-4Z', '#ffd070'),
    pool('win', 100, 80, 30, '#ffd070', 0.4),
    path(cloud(40, 110, 28) + cloud(160, 112, 30), '#b08ad0', 'opacity=".45" filter="url(#haze)"'),
    g('filter="url(#rim)"', [
      grave(30, 124, 1.4), cross(54, 126, 1.6), grave(146, 126, 1.6), cross(172, 122, 1.4), grave(110, 132, 1.2), cross(82, 134, 1.2),
      path(deadTree(196, 140, 70, -4), SIL),
      path('M-6 146V128Q60 124 100 130T206 128V146Z', SIL),
    ]),
    specks(R, 24, 0, 0, 200, 50, '#ffffff', 0.2, 0.7, 0.6),
    specks(R, 14, 20, 90, 180, 130, '#d0b0ff', 0.4, 1, 0.7),
  ]);
}

/** Blue-red land: a stormy volcanic island in a grey-blue sea, lightning striking the smoking peak. */
export function lur() {
  const R = rng(91017);
  return svg(base([[0, '#1a2440'], [0.5, '#4a5a80'], [1, '#c07050']], '#ffb080'), [
    rect('url(#sky)'),
    path(cloud(50, 26, 30) + cloud(140, 20, 34) + cloud(100, 36, 22), '#2a3048', 'opacity=".9" filter="url(#soft)"'),
    stroke('M120 20L114 34L120 38L108 62', 3, '#9ad0ff', 'opacity=".5" filter="url(#glow)"'),
    stroke('M120 20L114 34L120 38L108 62', 1, '#f4faff'),
    path('M54 96L92 62L102 60L140 96Z', '#3a2a2a'),
    path('M92 62Q97 58 102 60L100 66Q97 64 94 66Z', '#ffb040'),
    stroke('M97 64Q92 78 96 86Q92 92 94 96', 1.4, '#ff7020', 'filter="url(#soft)"'),
    stroke('M97 64Q92 78 96 86Q92 92 94 96', 0.7, '#ffe080'),
    path('M-6 94Q50 90 100 96T206 92V146H-6Z', '#24406a'),
    path('M-6 108Q60 102 120 110T206 106V146H-6Z', '#30588a'),
    stroke('M10 104q16 -4 30 0M130 120q20 -4 40 0M60 128q16 -3 30 0', 1, '#c8e4ff', 'opacity=".7"'),
    g('filter="url(#rim)"', [
      path('M-6 146V84Q10 78 22 86L36 104Q42 122 34 146Z', SIL),
      path('M206 146V96Q190 90 180 100L168 120Q166 136 172 146Z', SIL),
    ]),
    specks(R, 24, 40, 60, 170, 100, '#ffb070', 0.3, 0.9, 0.8),
  ]);
}

/** Black-green land: a fungal bog-forest, giant glowing mushrooms among rotting trunks over dark water. */
export function lbg() {
  const R = rng(91018);
  const shroom = (x, y, h, w, cap) => path(`M${x - w * 0.12} ${y}Q${x - w * 0.05} ${y - h * 0.6} ${x - w * 0.1} ${y - h}H${x + w * 0.1}Q${x + w * 0.05} ${y - h * 0.6} ${x + w * 0.12} ${y}Z`, SIL) + path(`M${x - w / 2} ${y - h}Q${x} ${y - h - w * 0.6} ${x + w / 2} ${y - h}Q${x} ${y - h + w * 0.12} ${x - w / 2} ${y - h}Z`, cap);
  return svg(base([[0, '#0e0a1a'], [0.55, '#2a2440'], [1, '#3a5a3a']], '#b0ff90'), [
    rect('url(#sky)'),
    g('opacity=".5"', [path(deadTree(60, 100, 40, 2) + deadTree(140, 100, 46, -2), '#1a2a1e')]),
    path('M-6 100H206V146H-6Z', '#0c140e'),
    path(cloud(50, 100, 26) + cloud(150, 104, 30), '#6a9a6a', 'opacity=".3" filter="url(#haze)"'),
    pool('m1', 96, 92, 30, '#b0ff70', 0.5), pool('m2', 150, 104, 20, '#c090ff', 0.45),
    shroom(96, 112, 30, 34, '#8ae060'), shroom(150, 118, 18, 22, '#b080f0'), shroom(76, 116, 12, 14, '#8ae060'),
    path('M90 114h20v1.4h-20Z', '#b0ff70', 'opacity=".4"'),
    g('filter="url(#rim)"', [
      path(deadTree(20, 140, 84, 3), SIL),
      path(deadTree(186, 140, 76, -4), SIL),
      path('M-6 146V126Q30 120 60 130Q70 136 66 146Z', SIL),
      path('M206 146V124Q170 122 150 132Q142 140 146 146Z', SIL),
      shroom(40, 128, 10, 12, SIL), shroom(164, 132, 8, 10, SIL),
    ]),
    specks(R, 30, 20, 60, 190, 130, '#c8ff90', 0.3, 1, 0.9),
    specks(R, 12, 20, 60, 190, 130, '#d0a0ff', 0.3, 1, 0.8),
  ]);
}

/** Red-white land: a mesa canyon at sunrise, red stone glowing gold, a sun-banner fortress on the far mesa. */
export function lwr() {
  const R = rng(91019);
  return svg(base([[0, '#f8a050'], [0.45, '#ffd890'], [1, '#fff0d0']], '#fff0c0'), [
    rect('url(#sky)'),
    pool('sun', 100, 70, 60, '#fff6d0', 0.9), circ(100, 70, 11, '#fffbea'),
    rays(100, 70, 13, 110, 22, '#fff2c0', 2.5, 0.3),
    path('M56 110L60 66L70 62H96L104 66L110 110Z', '#c0603a'), stroke('M70 70V108M84 66V108M96 68V108', 0.8, '#9a4024', 'opacity=".7"'),
    path('M66 62V50h4v-3h4v3h4v-3h4v3h4v-3h4v3h4V62Z M76 50V40h12v10Z', '#8a3a24'), path('M80 46h4v4h-4Z', '#ffd070'),
    stroke('M82 40V30', 0.8, '#5a2414'), path('M82 30h8l-2 3 2 3h-8Z', '#ffd040'),
    path('M116 110L120 72L130 70H170L178 74L184 110Z', '#b8502e'), stroke('M136 74V108M156 72V108', 0.8, '#8a3a20', 'opacity=".7"'),
    ridge(R, 96, 3, 6, '#d88a50'),
    path('M-6 108H206V146H-6Z', '#a84a28'), path('M-6 112Q60 108 100 112T206 110V114Q140 118 100 116T-6 118Z', '#c86a3a'), path('M60 146Q90 124 104 116Q118 110 140 110Q114 118 104 128Q94 138 96 146Z', '#5ab0d8', 'opacity=".85"'),
    g('filter="url(#rim)"', [
      path('M-6 146V70L10 66H30L36 72L44 120L50 146Z', SIL),
      path('M206 146V80L192 76H178L172 84L160 124L156 146Z', SIL),
      path('M-6 146V130Q60 124 100 132T206 128V146Z', SIL),
    ]),
    specks(R, 24, 30, 40, 170, 120, '#fff6c0', 0.3, 1, 0.8),
  ]);
}

/** Green-blue land: a misty river delta through a rainforest, waterfalls spilling from green cliffs into turquoise pools. */
export function lug() {
  const R = rng(91020);
  return svg(base([[0, '#2a6a6a'], [0.5, '#8ad0c0'], [1, '#d8f4ec']], '#d8fff0'), [
    rect('url(#sky)'),
    path(cloud(40, 40, 24) + cloud(160, 36, 26), '#ffffff', 'opacity=".6" filter="url(#haze)"'),
    path('M60 96V56Q70 50 80 54L84 96Z', '#3a7a5a'), path('M116 96V50Q128 44 140 50L144 96Z', '#3a7a5a'),
    path('M60 56Q70 50 80 54Q74 48 66 50Z M116 50Q128 44 140 50Q130 40 120 44Z', '#5aa04a'),
    path('M76 56h6v40h-6Z', '#e8fbff', 'opacity=".85"'), path('M124 50h7v46h-7Z', '#e8fbff', 'opacity=".85"'),
    path(cloud(79, 96, 8) + cloud(128, 96, 9), '#ffffff', 'opacity=".8" filter="url(#soft)"'),
    path('M-6 96Q60 92 100 98T206 94V146H-6Z', '#3ab0b0'),
    path('M30 112Q100 100 170 114Q120 126 60 120Z', '#7ae0d8', 'opacity=".75"'),
    g('filter="url(#rim)"', [
      oak(R, 18, 128, 64, SIL), oak(R, 186, 126, 70, SIL),
      path('M-6 146V124Q30 118 56 128L60 146Z', SIL),
      path('M206 146V122Q170 118 148 130L146 146Z', SIL),
      ...[[46, 126, 20, -1.2], [156, 126, 22, -1.9]].map(([x, y, L, a]) =>
        path(Array.from({ length: 7 }, (_, i) => { const t = a + (i - 3) * 0.28; return `M${x} ${y}Q${r1(x + Math.cos(t) * L * 0.6)} ${r1(y + Math.sin(t) * L * 0.6 - 4)} ${r1(x + Math.cos(t) * L)} ${r1(y + Math.sin(t) * L)}`; }).join(''), 'none', `stroke="${SIL}" stroke-width="2"`)),
    ]),
    specks(R, 24, 40, 60, 160, 130, '#ffffff', 0.3, 1, 0.8),
  ]);
}
