import { svg, lin, rad, blur, rect, path, g, circ, ridge, pine, oak, fern, grass, specks, smooth, rimFilter, rng, between, r1, shadow, eye } from './kit.mjs';
import { biped, taper } from './anatomy.mjs';

const GLOW = '#eaffb0';
const skyG = (top, mid, bot) => lin('sky', [[0, top], [0.58, mid], [1, bot]]);
const trunk = (x, w, top, fill, lean = 0) => path(`M${x - w / 2} 142C${x - w * 0.4} 100 ${x - w * 0.35 + lean} 40 ${x - w * 0.3 + lean} ${top}H${x + w * 0.3 + lean}C${x + w * 0.35 + lean} 40 ${x + w * 0.4} 100 ${x + w / 2} 142Z`, fill);

/** Green 2 (alternative): an elf archer, side-on, drawing a bow in a sunlit glade. */
export function g2elf() {
  const R = rng(212);
  const head = smooth([[96, 66], [97, 61], [101, 59], [105, 61], [106.5, 64], [108.5, 67.5, 0], [106, 68.5], [106, 71], [102.5, 73.5], [99.5, 74]]);
  const ear = smooth([[97.5, 65.5], [87, 59, 0], [97, 69]]);
  const hair = smooth([[96, 62], [93, 66], [91, 74], [93, 80], [96, 74], [97, 68]]);
  const torso = smooth([[95, 78], [100, 76.5], [104, 79], [105, 88], [104, 98], [96, 99], [93, 90], [93, 82]]);
  const cloak = smooth([[95, 78], [90, 86], [86, 98], [80, 108, 0], [90, 104], [96, 100]]);
  const legs = [taper([[102, 97, 5.6], [108.5, 109, 4.4], [108, 121, 3.4]]), taper([[97, 97, 5.6], [91, 110, 4.4], [86, 121.5, 3.4]])];
  const feet = smooth([[106, 120.5], [110, 120.5], [114.5, 124, 0], [105.5, 124, 0]]) + smooth([[84, 120.5], [88, 120.5], [90, 124, 0], [80.5, 124, 0]]);
  const bowArm = taper([[103, 80.5, 4.2], [116, 80.5, 3.4], [128, 80.5, 2.8]]);
  const drawArm = taper([[97, 80.5, 4.2], [85, 78, 3.4], [103.5, 71.5, 2.8]]);
  const quiver = '<rect x="88" y="71" width="5" height="18" rx="1.5" transform="rotate(-24 90 80)"/><path d="M84.5 70l-2-4M87 69l-.8-4.4M89.5 69.5l.8-4.2" stroke="#000" stroke-width="1.2"/>';
  const bow = 'M131 60Q142 80.5 131 101';
  return svg(
    [skyG('#102a1c', '#2e5f33', '#a7c060'), rad('sun', [[0, '#fff6c0', 0.9], [1, '#fff6c0', 0]], 0.72, 0.42, 0.45), rimFilter('rim', '#fff2c0', 0.6, -0.6), blur('soft', 1.6), blur('mist', 4)],
    [
      rect('url(#sky)'), rect('url(#sun)'),
      g('filter="url(#soft)" opacity=".5"', [trunk(30, 6, -2, '#2a5a32'), trunk(60, 5, -2, '#2a5a32'), trunk(170, 7, -2, '#2a5a32'), oak(R, 34, 40, 70, '#2a5a32'), oak(R, 166, 36, 76, '#2a5a32')]),
      ridge(R, 106, 3, 4, '#4f8a4a', 'opacity=".45" filter="url(#mist)"'),
      specks(R, 16, 0, 20, 200, 110, GLOW, 0.4, 1),
      trunk(6, 16, -2, '#122e1a'), trunk(194, 18, -2, '#122e1a'),
      path(smooth([[-6, 124], [40, 120], [100, 122], [160, 119], [206, 124], [206, 146], [-6, 146]]), '#1a3a1f'),
      shadow(98, 125, 40),
      g('filter="url(#rim)"', [`<g fill="#000">${quiver}</g>`, path(cloak, '#000'), path(hair, '#000'), path(ear, '#000'), ...legs.map((d) => path(d, '#000')), path(feet, '#000'), path(torso, '#000'), path(head, '#000'), path(drawArm, '#000'), path(bowArm, '#000'), circ(128.5, 80.5, 2.2, '#000'), `<path d="${bow}" fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round"/>`]),
      `<path d="M131 60L104 71.5L131 101" fill="none" stroke="#fff2c0" stroke-width=".55" opacity=".95"/>`,
      `<path d="M104 71.5L146 80.2" stroke="#fff2c0" stroke-width=".9"/><path d="M146 80.2l-3.8-2.2.2 4.2z" fill="#fff2c0"/>`,
      eye(103.5, 64.5, 0.7, '#d8ff8a'),
      grass(R, 124, 142, 70, '#10291a', 6, 15),
      fern(-4, 142, 50, -0.8, 0.05, '#0c2414', 12), fern(204, 142, 44, -2.2, -0.05, '#0c2414', 11),
    ],
  );
}

/** Green 4 (alternative): a giant spider gripping its web, strung between two old trees. */
export function g4spider() {
  const R = rng(424);
  const hub = [100, 64];
  const ceph = [100, 54];
  const spokes = [-78, -48, -18, 14, 46, 78, 102, 134, 166, 198, 228, 258];
  const at = (deg, rr) => { const r = (deg * Math.PI) / 180; return [hub[0] + Math.cos(r) * rr * 1.35, hub[1] + Math.sin(r) * rr]; };
  let web = '';
  for (const d of spokes) { const [x, y] = at(d, 120); web += `M${hub[0]} ${hub[1]}L${r1(x)} ${r1(y)}`; }
  for (let ring = 1; ring <= 7; ring++) {
    const rr = ring * 11;
    web += `M${spokes.map((d) => at(d, rr).map(r1).join(' ')).join('L')}Z`;
  }
  const legs = [];
  const legSpokes = [[-48, 44], [-18, 50], [14, 50], [46, 46]];
  for (const side of [1, -1]) {
    for (const [d, rr] of legSpokes) {
      const deg = side > 0 ? d : 180 - d;
      const foot = at(deg, rr);
      const base = [ceph[0] + side * 3, ceph[1] + 1];
      const mid = [(base[0] + foot[0]) / 2, (base[1] + foot[1]) / 2];
      const knee = [mid[0] + side * 2, mid[1] - 13];
      legs.push(taper([[base[0], base[1], 3.6], [knee[0], knee[1], 2.6], [foot[0], foot[1], 0.9]]));
    }
  }
  const head = smooth([[ceph[0] - 6, ceph[1] + 2], [ceph[0] - 6, ceph[1] - 5], [ceph[0], ceph[1] - 9], [ceph[0] + 6, ceph[1] - 5], [ceph[0] + 6, ceph[1] + 2], [ceph[0], ceph[1] + 5]]);
  const fangs = `M${ceph[0] - 2.5} ${ceph[1] - 8}l-1 -3.5 2 1.6zM${ceph[0] + 2.5} ${ceph[1] - 8}l1 -3.5 -2 1.6z`;
  const abdomen = smooth([[100, 57], [109, 61], [113, 71], [110, 83], [100, 89], [90, 83], [87, 71], [91, 61]]);
  const stubs = 'M10 34l18-6 1 3-18 6zM188 40l-18-5 -1 3 18 5zM12 104l16 4-1 3-16-4zM186 100l-16 6 1 3 16-6z';
  return svg(
    [skyG('#081a14', '#1e4030', '#6a8a50'), rad('moon', [[0, '#eaffc8', 0.85], [1, '#eaffc8', 0]], 0.5, 0.4, 0.55), rimFilter('rim', '#eaffc8', 0, -1), blur('soft', 1.4)],
    [
      rect('url(#sky)'), rect('url(#moon)'),
      specks(R, 20, 0, 0, 200, 120, '#eaffc8', 0.3, 0.8, 0.7),
      g('filter="url(#soft)" opacity=".6"', Array.from({ length: 12 }, (_, i) => pine(i * 18 + between(R, -5, 5), 120, between(R, 30, 46), '#1e4230'))),
      `<clipPath id="webclip"><rect x="16" y="-2" width="168" height="144"/></clipPath>`,
      `<g clip-path="url(#webclip)"><path d="${web}" fill="none" stroke="#eaffc8" stroke-width=".55" opacity=".6"/></g>`,
      `<path d="M28 30L${r1(at(-150, 120)[0])} ${r1(at(-150, 120)[1])}M172 36L${r1(at(-30, 120)[0])} ${r1(at(-30, 120)[1])}M28 108L${r1(at(150, 120)[0])} ${r1(at(150, 120)[1])}M172 104L${r1(at(30, 120)[0])} ${r1(at(30, 120)[1])}" stroke="#eaffc8" stroke-width="1.1" opacity=".75"/>`,
      trunk(6, 24, -2, '#0a1a12', 4), trunk(194, 26, -2, '#0a1a12', -4), path(stubs, '#0a1a12'),
      g('filter="url(#rim)"', [...legs.map((d) => path(d, '#000')), path(abdomen, '#000'), path(head, '#000'), path(fangs, '#000')]),
      eye(97.6, 50, 0.9, '#d8ff4a'), eye(102.4, 50, 0.9, '#d8ff4a', -1), eye(98.8, 47.2, 0.6, '#d8ff4a'), eye(101.2, 47.2, 0.6, '#d8ff4a', -1),
      path('M90 140C120 136 150 136 210 140V146H90Z', '#081610'),
      g('', Array.from({ length: 30 }, (_, i) => pine(i * 7 + between(R, -2, 2), 146, between(R, 8, 12), '#06120c'))),
    ],
  );
}
