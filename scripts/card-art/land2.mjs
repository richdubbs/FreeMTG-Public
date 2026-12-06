// Lands, three and five colors: landscapes that blend all their colors' places.
import { svg, lin, blur, rect, path, g, circ, rng, between, r1, ridge, peaks, pine, oak, grass, specks, moon, rimFilter, blobPath, fern } from './kit.mjs';
import { pool, stroke, rays, zap, bolt } from './spellkit.mjs';
import { cloud } from './pairs1.mjs';
import { fireGrad } from './pairs2.mjs';

const SIL = '#0b0a0c';
const base = (sky, rim) => [lin('sky', sky), rimFilter('rim', rim, 0, -1), blur('soft', 1.4), blur('glow', 2.4), blur('haze', 5), fireGrad()];
const ground = (y, fill) => path(`M-6 ${y}H206V146H-6Z`, fill);
const fronds = (x, y, L, a, n = 7, w = 2.2) => path(Array.from({ length: n }, (_, i) => { const t = a + (i - (n - 1) / 2) * 0.28; return `M${x} ${y}Q${r1(x + Math.cos(t) * L * 0.6)} ${r1(y + Math.sin(t) * L * 0.6 - 4)} ${r1(x + Math.cos(t) * L)} ${r1(y + Math.sin(t) * L)}`; }).join(''), 'none', `stroke="${SIL}" stroke-width="${w}"`);
const spire = (x, y, h, w) => path(`M${x - w / 2} ${y}V${y - h * 0.7}L${x} ${y - h}L${x + w / 2} ${y - h * 0.7}V${y}Z`, SIL);
const deadTree = (x, y, h, lean = 0) => {
  const t = (x0, y0, x1, y1, w0, w1) => { const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a); return `M${r1(x0 + nx * w0)} ${r1(y0 + ny * w0)}L${r1(x1 + nx * w1)} ${r1(y1 + ny * w1)}L${r1(x1 - nx * w1)} ${r1(y1 - ny * w1)}L${r1(x0 - nx * w0)} ${r1(y0 - ny * w0)}Z`; };
  return t(x, y, x + lean, y - h, h * 0.06, h * 0.02) + t(x + lean * 0.4, y - h * 0.45, x - h * 0.35, y - h * 0.8, h * 0.03, h * 0.008) + t(x + lean * 0.6, y - h * 0.62, x + h * 0.38, y - h * 0.92, h * 0.025, h * 0.006);
};

/** White-blue-black land: a city of pale crystal spires on a cliff above a dark sea, gold dusk light and violet clouds. */
export function lwub() {
  const R = rng(92001);
  return svg(base([[0, '#2a2050'], [0.5, '#7a7ab8'], [1, '#f0d8a8']], '#e8e0ff'), [
    rect('url(#sky)'),
    pool('sun', 100, 96, 60, '#ffe0a0', 0.7),
    path(cloud(40, 30, 26) + cloud(160, 26, 28), '#4a3a78', 'opacity=".8" filter="url(#soft)"'),
    g('opacity=".9"', [[60, 92, 40, 7], [76, 92, 56, 8], [92, 92, 70, 9], [108, 92, 62, 8], [124, 92, 46, 7], [140, 92, 34, 6]].map(([x, y, h, w]) => spire(x, y, h, w).replace(SIL, '#d8e0f4'))),
    path('M50 92H150L156 100H44Z', '#b8c0dc'),
    ...[76, 92, 108].map((x) => circ(x, 60, 1.6, '#ffe8a0')),
    path('M-6 100H206V146H-6Z', '#141a3a'),
    path('M90 104h20v1.4h-20ZM94 110h12v1.2h-12Z', '#ffe0a0', 'opacity=".5"'),
    g('filter="url(#rim)"', [
      path('M-6 146V78Q16 72 30 82L40 104Q44 124 38 146Z', SIL),
      path('M206 146V84Q186 80 176 92L164 116Q162 134 168 146Z', SIL),
      spire(20, 78, 18, 4), spire(28, 82, 12, 3),
    ]),
    specks(R, 24, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.6),
  ]);
}

/** Blue-black-red land: a storm-wracked black coast, lightning over a sea of fire-lit waves and a ruined tower. */
export function lubr() {
  const R = rng(92002);
  return svg(base([[0, '#0a0a1e'], [0.5, '#3a1a4a'], [1, '#a03a2a']], '#ff9070'), [
    rect('url(#sky)'),
    path(cloud(40, 24, 30) + cloud(130, 18, 34) + cloud(180, 34, 22), '#1a1030', 'opacity=".9" filter="url(#soft)"'),
    zap(bolt(130, 20, 112, 80, 7), 1.2, '#8ab8ff', '#f4faff'),
    pool('ember', 120, 100, 50, '#ff6030', 0.6),
    path('M-6 96Q50 92 100 98T206 94V146H-6Z', '#1a2448'),
    path('M-6 110Q60 104 120 112T206 108V146H-6Z', '#24305a'),
    stroke('M20 106q14 -4 28 0M110 118q18 -4 36 0M60 130q16 -3 32 0', 1, '#ff9060', 'opacity=".7"'),
    g('filter="url(#rim)"', [
      path('M-6 146V82Q12 76 24 86L36 108Q42 126 36 146Z', SIL),
      path('M206 146V72Q190 66 178 78L166 104Q162 128 168 146Z', SIL),
      path('M180 76V40l3 -4 2 3 3 -5 3 4V76Z', SIL),
    ]),
    path('M183 50h3v5h-3Z', '#ff7040'),
    specks(R, 30, 40, 40, 180, 120, '#ffa070', 0.3, 1, 0.8),
  ]);
}

/** Black-red-green land: a primal jungle of giant ferns under a blood-red sky, a smoking volcano and bones in the grass. */
export function lbrg() {
  const R = rng(92003);
  return svg(base([[0, '#2a0818'], [0.5, '#8a2a1a'], [1, '#c0a040']], '#ffb070'), [
    rect('url(#sky)'),
    moon(150, 40, 12, '#ff6040', 2),
    path('M30 96L60 54L72 54L100 96Z', '#3a1418'),
    path(cloud(66, 40, 18) + cloud(80, 28, 14), '#3a1418', 'opacity=".8" filter="url(#soft)"'),
    path('M60 54Q66 50 72 54L70 58Q66 56 62 58Z', '#ff8030'),
    ridge(R, 98, 3, 6, '#2a3a18'),
    g('opacity=".85"', [oak(R, 120, 106, 32, '#1a2a12'), oak(R, 160, 104, 36, '#1a2a12'), oak(R, 40, 108, 28, '#1a2a12')]),
    ridge(R, 110, 3, 8, '#18240e'),
    g('filter="url(#rim)"', [
      fern(6, 140, 56, -1.1, 0.03, SIL, 14), fern(20, 142, 46, -1.5, 0.02, SIL, 12), fern(194, 140, 56, -2.05, -0.03, SIL, 14), fern(180, 142, 46, -1.65, -0.02, SIL, 12),
      path('M-6 146V128Q60 122 100 130T206 126V146Z', SIL),
    ]),
    path('M88 126a6 5 0 1 1 12 0v3h-12Z', '#e8dcc0'), circ(91.5, 125.5, 1.2, '#2a0a10'), circ(96.5, 125.5, 1.2, '#2a0a10'),
    stroke('M104 130q6 -8 16 -6M106 132q6 -6 14 -4M108 134q5 -4 11 -2M110 128v8', 1.2, '#e8dcc0'),
    specks(R, 30, 20, 40, 180, 130, '#ffc080', 0.3, 1, 0.9),
  ]);
}

/** White-red-green land: a vast golden savanna at sunrise, a great lone tree and distant flat-topped mountains. */
export function lwrg() {
  const R = rng(92004);
  return svg(base([[0, '#f08a40'], [0.45, '#ffd080'], [1, '#e8e0a0']], '#fff0c0'), [
    rect('url(#sky)'),
    pool('sun', 70, 80, 60, '#fff4c8', 0.9), circ(70, 80, 12, '#fffbea'),
    rays(70, 80, 14, 100, 20, '#fff2c0', 2.5, 0.3),
    path('M100 92V80L110 76H150L158 80V92Z M150 92V84L156 82H180L186 86V92Z', '#c07048'),
    ridge(R, 94, 2, 6, '#c8a050'),
    ridge(R, 106, 2, 6, '#a8903a'),
    g('filter="url(#rim)"', [
      path('M148 128L150 96L146 90L136 86M150 96L156 88L168 84M150 98L140 94', 'none', `stroke="${SIL}" stroke-width="3"`),
      path('M120 88Q150 70 182 86Q170 92 150 90Q132 94 120 88Z', SIL),
      ground(126, SIL),
      grass(R, 120, 132, 70, SIL, 8, 18),
    ]),
    specks(R, 24, 0, 60, 200, 120, '#fff6c0', 0.3, 1, 0.8),
  ]);
}

/** White-blue-green land: a serene highland of terraced green hills and blue lakes, a white temple on the hill under a clear sky. */
export function lwug() {
  const R = rng(92005);
  return svg(base([[0, '#6ab0e8'], [0.5, '#c8e8f8'], [1, '#f0f8e8']], '#fff8d8'), [
    rect('url(#sky)'),
    pool('sun', 160, 34, 40, '#fff8d8', 0.9), circ(160, 34, 9, '#fffef4'),
    path(cloud(50, 30, 22), '#ffffff', 'opacity=".85" filter="url(#soft)"'),
    ridge(R, 80, 4, 4, '#8ab8a0'),
    path('M50 92Q100 60 150 92Z', '#8ac878'),
    path('M84 72h32v-3h-32Z M86 69v-12h4v12ZM96 69v-12h4v12ZM106 69v-12h4v12Z M82 57h36l-18 -8Z', '#f4f6f0'),
    ridge(R, 90, 3, 5, '#6aa858'),
    path('M30 100Q100 90 170 100Q120 108 60 106Z', '#6ac0e8'),
    ridge(R, 108, 3, 6, '#4a8a42'),
    path('M60 120Q110 112 150 122Q110 128 70 126Z', '#8ad0f0', 'opacity=".9"'),
    g('filter="url(#rim)"', [
      pine(16, 132, 44, SIL), pine(30, 136, 30, SIL), oak(R, 186, 134, 56, SIL),
      path('M-6 146V130Q40 124 70 132L76 146Z', SIL),
      path('M206 146V128Q170 126 150 134L146 146Z', SIL),
    ]),
    stroke('M60 40q3 -2 6 0q3 -2 6 0M90 30q3 -2 6 0q3 -2 6 0', 1, '#4a6a8a'),
    specks(R, 16, 40, 60, 170, 120, '#ffffff', 0.3, 0.9, 0.7),
  ]);
}

/** White-black-green land: a sacred grove of ancient trees around white stone tombs, golden light and violet shadow. */
export function lwbg() {
  const R = rng(92006);
  const tomb = (x, y, w, h) => path(`M${x - w / 2} ${y}V${y - h}Q${x} ${y - h - w * 0.6} ${x + w / 2} ${y - h}V${y}Z`, '#e8e4d8') + path(`M${x - w * 0.12} ${y - h * 0.85}h${w * 0.24}v${h * 0.5}h${-w * 0.24}Z M${x - w * 0.3} ${y - h * 0.7}h${w * 0.6}v${h * 0.14}h${-w * 0.6}Z`, '#8a7aa8');
  return svg([...base([[0, '#2a2040'], [0.5, '#6a7a4a'], [1, '#e8d090']], '#fff0b0'), lin('shaft', [[0, '#fff4c0', 0.6], [1, '#fff4c0', 0]])], [
    rect('url(#sky)'),
    path('M90 -2h16l24 148h-24Z', 'url(#shaft)'),
    ridge(R, 100, 3, 6, '#3a4a2a'),
    tomb(80, 112, 14, 16), tomb(104, 110, 18, 22), tomb(128, 112, 14, 16),
    path(cloud(60, 116, 22) + cloud(150, 118, 24), '#9a7ac0', 'opacity=".4" filter="url(#haze)"'),
    g('filter="url(#rim)"', [
      oak(R, 22, 134, 86, SIL), oak(R, 180, 134, 80, SIL),
      path('M-6 146V128Q60 120 100 128T206 126V146Z', SIL),
      grass(R, 124, 136, 40, SIL, 4, 10),
    ]),
    specks(R, 30, 40, 40, 170, 120, '#fff8c0', 0.3, 1, 0.8),
    specks(R, 12, 40, 90, 170, 130, '#c8a0ff', 0.3, 1, 0.7),
  ]);
}

/** White-blue-red land: a mountain monastery of tiered roofs built onto a terraced red peak, sunrise gold, blue sky and bands of mist. */
export function lwur() {
  const R = rng(92007);
  const tier = (cx, y, w) => path(`M${cx - w / 2 - 4} ${y}Q${cx} ${y - 3} ${cx + w / 2 + 4} ${y}L${cx + w / 2 - 2} ${y - 6}H${cx - w / 2 + 2}Z`, '#8a2a20') + path(`M${cx - w / 2 + 2} ${y + 8}V${y}H${cx + w / 2 - 2}V${y + 8}Z`, '#f0e4d0');
  return svg(base([[0, '#3a6ab0'], [0.5, '#a8c8e8'], [1, '#ffc890']], '#fff0d0'), [
    rect('url(#sky)'),
    pool('sun', 50, 90, 50, '#fff0c0', 0.8), circ(50, 90, 10, '#fffbea'),
    peaks(R, 100, 30, 60, 4, '#a85a40'),
    path('M70 140L104 76H156L190 140Z', '#b8664a'),
    stroke('M86 112H172M80 124H180M94 98H166M100 86H160', 1, '#8a4430'), path('M94 98h72v3h-72Z M86 112h86v3h-86Z', '#7a9a4a', 'opacity=".8"'),
    tier(130, 84, 40), tier(130, 76, 30), tier(130, 68, 20), path('M128 60l2 -8l2 8Z', '#8a2a20'),
    ...[[118, 82], [126, 82], [134, 82], [142, 82], [124, 74], [136, 74]].map(([x, y]) => path(`M${x} ${y}h2.4v3h-2.4Z`, '#ffb040')),
    path('M-6 96Q50 88 100 96T206 92V104Q150 98 100 104T-6 104Z', '#ffffff', 'opacity=".55" filter="url(#soft)"'),
    path('M-6 118Q60 110 120 118T206 114V124Q140 118 100 124T-6 124Z', '#ffffff', 'opacity=".45" filter="url(#soft)"'),
    g('filter="url(#rim)"', [
      path('M-6 146V96L10 84L22 92L34 110L40 146Z', SIL),
      path('M206 146V90L188 78L176 96L166 118L162 146Z', SIL),
      pine(186, 80, 14, SIL), pine(14, 86, 12, SIL),
    ]),
    specks(R, 16, 40, 40, 170, 110, '#fff6d0', 0.3, 0.9, 0.7),
  ]);
}

/** Blue-black-green land: a mangrove swamp at twilight, arching roots lifting the trees over still black-blue water that mirrors the moon, green spores glowing. */
export function lubg() {
  const R = rng(92008);
  const roots = (x, y, h, w) => path(Array.from({ length: 6 }, (_, i) => { const dx = (i - 2.5) * w; return `M${x + dx * 0.1} ${y - h}C${x + dx * 0.6} ${y - h * 0.9} ${x + dx * 1.1} ${y - h * 0.5} ${x + dx * 1.2} ${y}`; }).join(''), 'none', `stroke="${SIL}" stroke-width="2.4"`);
  return svg(base([[0, '#0a1a2a'], [0.5, '#1e3a4a'], [1, '#3a6a5a']], '#a0ffd0'), [
    rect('url(#sky)'),
    moon(100, 30, 9, '#d0f0f0', 2.4),
    g('opacity=".5"', [oak(R, 70, 92, 30, '#13283a'), oak(R, 130, 94, 28, '#13283a')]),
    path('M-6 100H206V146H-6Z', '#123048'),
    path('M-6 100H206V104H-6Z', '#2a5a6a', 'opacity=".6"'),
    circ(100, 128, 8, '#d0f0f0', 'opacity=".35" filter="url(#soft)"'), stroke('M88 124h24M92 132h16', 0.8, '#d0f0f0', 'opacity=".5"'),
    path(cloud(60, 102, 26) + cloud(150, 104, 28), '#5a9a8a', 'opacity=".3" filter="url(#haze)"'),
    g('filter="url(#rim)"', [oak(R, 30, 86, 56, SIL), roots(30, 120, 34, 8), oak(R, 172, 84, 60, SIL), roots(172, 120, 36, 8)]),
    g('opacity=".35" transform="translate(0 240) scale(1 -1)"', [roots(30, 120, 34, 8), roots(172, 120, 36, 8)]),
    specks(R, 40, 20, 50, 190, 130, '#a0ffb0', 0.3, 1.1, 0.9),
    specks(R, 14, 20, 50, 190, 130, '#c0a0ff', 0.3, 0.9, 0.7),
  ]);
}

/** White-black-red land: a battlefield plain at dusk, broken banners and swords in the earth under a red sun and violet sky. */
export function lwbr() {
  const R = rng(92009);
  const sword = (x, y, h, lean) => path(`M${x - 0.8} ${y}L${x - 0.8 + lean} ${y - h}h1.6L${x + 0.8} ${y}Z M${x - 4 + lean * 0.9} ${y - h * 0.82}h8v1.6h-8Z`, SIL);
  return svg(base([[0, '#2a1440'], [0.5, '#a04060'], [1, '#ffc080']], '#ffd0a0'), [
    rect('url(#sky)'),
    pool('sun', 120, 92, 50, '#ffd080', 0.8), circ(120, 92, 14, '#ff8a50'),
    ridge(R, 98, 2, 6, '#7a3a4a'),
    ridge(R, 110, 2, 6, '#4a2030'),
    g('filter="url(#rim)"', [
      stroke('M30 136L36 76', 1.6), path('M36 76h20l-6 6 6 6h-20Z', SIL),
      stroke('M170 136L162 84', 1.4), path('M162 84l-16 4 4 5 -4 5 16 -2Z', SIL),
      sword(70, 132, 22, 2), sword(96, 136, 18, -2), sword(140, 130, 20, 3), sword(118, 138, 14, -1),
      path('M-6 146V128Q60 124 100 130T206 128V146Z', SIL),
    ]),
    path('M40 78h12l-3 4 3 4h-12Z', '#e8d8b0', 'opacity=".5"'),
    specks(R, 30, 20, 40, 190, 120, '#ffc080', 0.3, 1, 0.8),
  ]);
}

/** Blue-red-green land: a glacier valley meeting a jungle, an erupting peak beyond and an aurora over the sky. */
export function lurg() {
  const R = rng(92010);
  return svg(base([[0, '#0e2040'], [0.5, '#2a6080'], [1, '#c08060']], '#c0f0ff'), [
    rect('url(#sky)'),
    stroke('M-6 30Q50 14 100 28T206 20', 6, '#60f0a0', 'opacity=".35" filter="url(#glow)"'),
    stroke('M-6 40Q60 24 110 36T206 30', 4, '#60c0ff', 'opacity=".3" filter="url(#glow)"'),
    path('M120 92L146 56L156 56L180 92Z', '#4a2a2a'),
    path('M146 56Q151 52 156 56L154 60Q151 58 148 60Z', '#ff9030'),
    path(cloud(151, 44, 12) + cloud(160, 34, 10), '#3a2a2a', 'opacity=".8" filter="url(#soft)"'),
    path('M10 96L44 52L60 60L92 96Z', '#dceef8'), path('M44 52L60 60L52 66L40 62Z', '#ffffff'),
    path('M-6 96H206V146H-6Z', '#3a7090'),
    path('M30 104Q100 96 170 106Q110 114 50 110Z', '#8ad8f0'),
    g('opacity=".85"', [oak(R, 120, 112, 28, '#1e4a1e'), oak(R, 150, 110, 30, '#1e4a1e'), oak(R, 176, 112, 26, '#1e4a1e')]),
    g('filter="url(#rim)"', [
      pine(16, 136, 50, SIL), pine(34, 138, 34, SIL),
      fronds(186, 146, 44, -1.9, 9, 3),
      path('M-6 146V128Q60 122 100 130T206 126V146Z', SIL),
    ]),
    specks(R, 30, 0, 0, 200, 60, '#ffffff', 0.2, 0.7, 0.7),
  ]);
}

/** Five-color land: a world-crossroads where five landscapes meet around a glowing stone circle, each color's light from a different side. */
export function lwubrg() {
  const R = rng(92011);
  const stone = (x, y, w, h) => path(`M${x - w / 2} ${y}L${x - w * 0.4} ${y - h}Q${x} ${y - h - w * 0.3} ${x + w * 0.4} ${y - h}L${x + w / 2} ${y}Z`, SIL);
  return svg([...base([[0, '#1a1a3a'], [0.5, '#6a5a8a'], [1, '#e8c890']], '#ffffff'), lin('band', [[0, '#ffe080'], [0.25, '#60a8ff'], [0.5, '#a070e0'], [0.75, '#ff6040'], [1, '#50d060']], 1, 0)], [
    rect('url(#sky)'),
    path('M-6 60Q100 30 206 60V80Q100 50 -6 80Z', 'url(#band)', 'opacity=".45" filter="url(#haze)"'),
    pool('w', 20, 90, 40, '#ffe080', 0.6), pool('u', 60, 84, 40, '#60a8ff', 0.6), pool('b', 100, 80, 40, '#a070e0', 0.6), pool('r', 140, 84, 40, '#ff6040', 0.6), pool('gg', 180, 90, 40, '#50d060', 0.6),
    ridge(R, 100, 3, 6, '#3a3050'),
    pool('core', 100, 100, 26, '#ffffff', 0.9),
    path('M100 100L100 20', 'none', 'stroke="#ffffff" stroke-width="3" opacity=".6" filter="url(#glow)"'),
    g('filter="url(#rim)"', [
      stone(60, 112, 9, 22), stone(80, 106, 8, 20), stone(100, 104, 8, 22), stone(120, 106, 8, 20), stone(140, 112, 9, 22),
      pine(14, 130, 40, SIL), oak(R, 186, 132, 54, SIL),
      path('M-6 146V124Q60 118 100 124T206 122V146Z', SIL),
    ]),
    ...[['#ffe080', 60], ['#60a8ff', 80], ['#a070e0', 100], ['#ff6040', 120], ['#50d060', 140]].map(([c, x]) => circ(x, x === 100 ? 90 : x === 60 || x === 140 ? 96 : 92, 1.8, c)),
    specks(R, 30, 0, 0, 200, 80, '#ffffff', 0.2, 0.8, 0.7),
  ]);
}
