// Hand-drawn side-view animal templates, facing right, feet on y = 100, about 100 wide.
// Each template is a body outline (head, neck and trunk, no legs) plus separate legs that pivot at the shoulder or hip,
// so one drawing can stand, walk, stalk or charge. Place with beast(...), which returns SVG and the eye position.
import { r1, smooth } from './kit.mjs';

const T = {
  canine: {
    body: [[98, 33, 0], [95, 36], [88, 38], [82, 40], [78, 44], [76, 50], [75, 58], [70, 65], [62, 67], [54, 65], [40, 60], [30, 62], [24, 64], [12, 62], [11, 52], [14, 46], [20, 43], [30, 42], [46, 44], [60, 40], [68, 34], [72, 24], [73, 20], [75, 10, 0], [79, 20], [84, 22], [88, 26], [96, 30]],
    front: { at: [67, 56], pts: [[72, 50], [73, 64], [70, 72], [69, 82], [69, 90], [71, 96], [75, 100, 0], [66, 100, 0], [64, 93], [63, 82], [62, 70], [60, 54]] },
    hind: { at: [21, 52], pts: [[30, 48], [32, 62], [28, 73], [24, 82], [22, 88], [23, 96], [27, 100, 0], [17, 100, 0], [16, 94], [13, 86, 0], [12, 76], [10, 62], [13, 48]] },
    tail: [[14, 47], [6, 50], [0, 58], [-2, 66, 0], [3, 60], [9, 54], [15, 52]],
    eye: [86, 26],
    jaw: [[82, 40], [92, 37.4], [96, 37]],
  },
  bear: {
    body: [[99, 52, 0], [97, 56], [90, 58], [84, 60], [80, 64], [78, 72], [74, 80], [64, 82], [40, 82], [26, 80], [14, 72], [10, 56], [14, 44], [30, 38], [50, 40], [64, 31], [74, 35], [78, 37], [79.5, 31.5], [83, 29.5], [86.5, 32.5], [90, 37], [93, 43], [98, 48]],
    front: { at: [70, 66], pts: [[78, 58], [80, 74], [78, 90], [79, 96], [83, 100, 0], [66, 100, 0], [66, 92], [64, 78], [62, 62]] },
    hind: { at: [22, 62], pts: [[32, 56], [35, 72], [32, 84], [31, 94], [35, 100, 0], [18, 100, 0], [16, 90], [13, 76], [12, 60]] },
    tail: [[12, 50], [8, 50], [9, 54]],
    eye: [90, 43],
    jaw: [[84, 60], [94, 57], [98, 55]],
  },
  deer: {
    body: [[99, 24, 0], [96, 28], [90, 30], [86, 31], [82, 34], [78, 44], [76, 52], [72, 60], [64, 62], [48, 60], [34, 60], [26, 60], [18, 58], [14, 50], [16, 42], [22, 40], [40, 41], [56, 40], [64, 38], [70, 28], [73, 19], [66, 10, 0], [76, 14], [80, 16], [88, 20], [96, 22]],
    front: { at: [66, 52], pts: [[70, 48], [71, 62], [69, 74], [70, 84], [70, 96], [72.5, 100, 0], [66, 100, 0], [66, 90], [65, 76], [63, 62], [61, 48]] },
    hind: { at: [22, 48], pts: [[30, 44], [32, 58], [28, 66], [24, 72], [23, 80], [24, 96], [26.5, 100, 0], [20, 100, 0], [19, 92], [17, 80], [15.5, 74, 0], [15, 62], [14, 48]] },
    tail: [[16, 43], [12, 44], [13, 49]],
    eye: [86, 21],
    jaw: [[86, 31], [94, 29], [98, 27]],
    antlerBase: [[75, 15], [79, 15]],
  },
};

const rot = ([x, y, s], [cx, cy], a) => {
  const r = (a * Math.PI) / 180, dx = x - cx, dy = y - cy;
  return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r), s];
};

/** A lifted front leg: forearm folded back under the chest, paw tucked. */
const liftedFront = (f) => {
  const [ax, ay] = f.at;
  return [[ax + 5, ay - 6], [ax + 6, ay + 8], [ax + 4, ay + 16], [ax + 10, ay + 22], [ax + 13, ay + 26, 0], [ax + 6, ay + 28], [ax - 1, ay + 22], [ax - 4, ay + 12], [ax - 6, ay - 2]];
};

/**
 * Draw a beast. o: { kind: 'canine' | 'bear' | 'deer', x (center), ground, s (scale; template is about 100 wide), flip (face left),
 *   legs: { fn, ff, hn, hf } swing angles in degrees (front near/far, hind near/far), lift (near front paw raised),
 *   fill, farFill, extra: SVG drawn inside the template space after the body (spots, patches), bodyEdit(points) to change the outline,
 *   open: jaw opening (0..1) }
 * Returns { svg, eye: [x, y], at: (x, y) => picture coords of a template point }.
 */
export function beast(o) {
  const t = T[o.kind];
  const s = o.s ?? 1, L = o.legs ?? {};
  const fx = o.flip ? -1 : 1;
  const ty0 = (1 - (o.legScale ?? 1)) * 46;
  const tx = o.x - 50 * s * fx, ty = o.ground - 100 * s + ty0 * s;
  const at = (x, y) => [tx + x * s * fx, ty + y * s];
  let body = t.body.map((p) => [...p]);
  if (o.open && t.jaw) {
    const [j0, j1, j2] = t.jaw, k = o.open;
    const idx = body.findIndex(([x, y]) => x === j0[0] && y === j0[1]);
    if (idx > 0) body = [...body.slice(0, idx - 1), [j2[0] - 2, j2[1] - 1.5], [j2[0] - 10, j2[1] + 0.5], [j2[0] - 1, j2[1] + 6 * k, 0], [j1[0] - 3, j1[1] + 6.5 * k], ...body.slice(idx)];
  }
  if (o.bodyEdit) body = o.bodyEdit(body);
  const ky = o.legScale ?? 1;
  const leg = (part, a, lifted) => smooth((lifted ? liftedFront(part) : part.pts).map(([x, y, sh]) => [x, part.at[1] + (y - part.at[1]) * ky, sh]).map((p) => rot(p, part.at, a)));
  const shift = (d, dx, dy) => `<path d="${d}" transform="translate(${dx} ${dy})"/>`;
  const farF = leg(t.front, L.ff ?? 0), farH = leg(t.hind, L.hf ?? 0);
  const svg = `<g transform="translate(${r1(tx)} ${r1(ty)}) scale(${r1(s * fx)} ${r1(s)})">` +
    `<g fill="${o.farFill ?? '#000'}">${shift(farF, 5, -1)}${shift(farH, 5, -1)}</g>` +
    `<g fill="${o.fill ?? '#222'}">${t.tail ? `<path d="${smooth(o.tail ?? t.tail)}"/>` : ''}<path d="${smooth(body)}"/><path d="${leg(t.hind, L.hn ?? 0)}"/><path d="${leg(t.front, L.fn ?? 0, o.lift)}"/></g>` +
    (o.extra ?? '') + `</g>`;
  return { svg, eye: at(...t.eye), at, kind: o.kind };
}

export const TEMPLATES = T;
