/**
 * The five sculptural 3D Magic color planes (White, Blue, Black, Red, Green): atmospheric environments, smooth contoured terrain & liquid sheets,
 * bespoke architectural monuments, and animated 3D world objects.
 */
import { MAT_MAGMA, MAT_ORGANIC, MAT_WATER, MeshBuilder, xform } from './mesh';
import { hexRgb, mixRgb, norm3, seeded, type ManaPlaneId, type RGB, type Vec3 } from './types';

export interface PlaneEnvironment {
  camEye: Vec3;
  camTarget: Vec3;
  camDriftX: number;
  camDriftY: number;
  skyZenith: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  skyNadir: RGB;
  sunDir: Vec3;
  celestialStyle: number;
  sunColor: RGB;
  skyAmbient: RGB;
  groundBounce: RGB;
  underBounce: RGB;
  fogColor: RGB;
  fogDensity: number;
  valleyMist: number;
  edgeTint: RGB;
}

export const PLANE_ENVIRONMENT: Readonly<Record<ManaPlaneId, PlaneEnvironment>> = {
  W: {
    camEye: [0, 5.2, 22],
    camTarget: [0, 3.8, -44],
    camDriftX: 0.6,
    camDriftY: 0.2,
    skyZenith: hexRgb('#1f56a3'),
    skyMid: hexRgb('#548ac4'),
    skyHorizon: hexRgb('#f2c374'),
    skyNadir: hexRgb('#3b3025'),
    sunDir: norm3([0.27, 0.33, -0.9]),
    celestialStyle: 0,
    sunColor: [1.0, 0.92, 0.74],
    skyAmbient: [0.52, 0.58, 0.7],
    groundBounce: [0.64, 0.54, 0.38],
    underBounce: [0.32, 0.26, 0.16],
    fogColor: hexRgb('#d4b180'),
    fogDensity: 0.0072,
    valleyMist: 0.32,
    edgeTint: [1.0, 0.95, 0.8],
  },
  U: {
    camEye: [0, 5.8, 22],
    camTarget: [0, 4.2, -44],
    camDriftX: 0.65,
    camDriftY: 0.24,
    skyZenith: hexRgb('#040d24'),
    skyMid: hexRgb('#0a2e5c'),
    skyHorizon: hexRgb('#1e82ba'),
    skyNadir: hexRgb('#030816'),
    sunDir: norm3([-0.24, 0.24, -0.94]),
    celestialStyle: 1,
    sunColor: [0.7, 0.92, 1.05],
    skyAmbient: [0.24, 0.42, 0.65],
    groundBounce: [0.09, 0.25, 0.42],
    underBounce: [0.16, 0.6, 0.84],
    fogColor: hexRgb('#0e3a62'),
    fogDensity: 0.0076,
    valleyMist: 0.55,
    edgeTint: [0.48, 0.9, 1.0],
  },
  B: {
    camEye: [0, 4.7, 22],
    camTarget: [0, 3.6, -44],
    camDriftX: 0.55,
    camDriftY: 0.18,
    skyZenith: hexRgb('#06030e'),
    skyMid: hexRgb('#180c2c'),
    skyHorizon: hexRgb('#381d52'),
    skyNadir: hexRgb('#040209'),
    sunDir: norm3([-0.24, 0.19, -0.95]),
    celestialStyle: 2,
    sunColor: [0.82, 0.64, 1.05],
    skyAmbient: [0.23, 0.16, 0.35],
    groundBounce: [0.1, 0.19, 0.25],
    underBounce: [0.18, 0.38, 0.4],
    fogColor: hexRgb('#1d1030'),
    fogDensity: 0.0082,
    valleyMist: 0.95,
    edgeTint: [0.78, 0.56, 1.0],
  },
  R: {
    camEye: [0, 5.5, 22],
    camTarget: [0, 3.6, -44],
    camDriftX: 0.6,
    camDriftY: 0.22,
    skyZenith: hexRgb('#19080a'),
    skyMid: hexRgb('#4c1310'),
    skyHorizon: hexRgb('#b84116'),
    skyNadir: hexRgb('#1a0604'),
    sunDir: norm3([0.3, 0.28, -0.91]),
    celestialStyle: 3,
    sunColor: [1.02, 0.68, 0.36],
    skyAmbient: [0.36, 0.17, 0.14],
    groundBounce: [0.64, 0.24, 0.08],
    underBounce: [1.0, 0.42, 0.11],
    fogColor: hexRgb('#521a0f'),
    fogDensity: 0.0078,
    valleyMist: 0.52,
    edgeTint: [1.0, 0.58, 0.26],
  },
  G: {
    camEye: [0, 5.0, 22],
    camTarget: [0, 3.9, -44],
    camDriftX: 0.58,
    camDriftY: 0.2,
    skyZenith: hexRgb('#061d17'),
    skyMid: hexRgb('#0e3c29'),
    skyHorizon: hexRgb('#4b8c52'),
    skyNadir: hexRgb('#06150c'),
    sunDir: norm3([0.36, 0.4, -0.84]),
    celestialStyle: 4,
    sunColor: [0.98, 0.92, 0.64],
    skyAmbient: [0.24, 0.48, 0.34],
    groundBounce: [0.2, 0.46, 0.23],
    underBounce: [0.16, 0.54, 0.28],
    fogColor: hexRgb('#1a4029'),
    fogDensity: 0.0075,
    valleyMist: 0.72,
    edgeTint: [0.66, 1.0, 0.58],
  },
};

// =========================================================================================================================================
// 1. WHITE — Sunlit Plains (Luminous ivory basilicas & domes, open arched arcades, marble canal quays, solar flame altars & sky arch)
// =========================================================================================================================================

function addSunlitBasilica(m: MeshBuilder, base: Vec3, width: number, height: number, ivory: RGB, cream: RGB, gold: RGB, sunGlow: RGB): void {
  const [x, y, z] = base;
  m.addBox({ center: [x, y + 1.2, z], size: [width * 1.32, 2.4, width * 1.32], topScale: [0.9, 0.9], color: cream });
  m.addBox({ center: [x, y + 2.4 + height * 0.34, z], size: [width, height * 0.68, width], topScale: [0.92, 0.92], color: ivory });
  for (const s of [-1, 1] as const) {
    m.addBox({
      center: [x + s * width * 0.46, y + 2.4 + height * 0.3, z],
      size: [width * 0.16, height * 0.6, width * 0.85],
      color: cream,
      topColor: gold,
    });
  }
  const midY = y + 2.4 + height * 0.68;
  m.addBox({ center: [x, midY + 0.45, z], size: [width * 1.02, 0.9, width * 1.02], color: gold, emissive: 0.18 });
  m.addArch({
    center: [x, y + 2.5, z + width * 0.48],
    span: width * 0.34,
    height: height * 0.42,
    thickness: width * 0.07,
    depth: 0.35,
    segments: 16,
    color: gold,
    innerColor: sunGlow,
    emissive: 0.4,
  });
  m.addBox({
    center: [x, y + 2.5 + height * 0.21, z + width * 0.46],
    size: [width * 0.26, height * 0.38, 0.2],
    color: sunGlow,
    emissive: 0.95,
  });
  const drumH = height * 0.24;
  m.addPrism({
    base: [x, midY + 0.9, z],
    height: drumH,
    radiusBottom: width * 0.38,
    radiusTop: width * 0.36,
    sides: 12,
    fluted: true,
    color: ivory,
    capColor: gold,
  });
  m.addDome({
    base: [x, midY + 0.9 + drumH, z],
    radius: width * 0.4,
    height: width * 0.36,
    sides: 14,
    rings: 5,
    color: gold,
    trimColor: sunGlow,
    emissive: 0.2,
  });
}

function buildWhiteWorld(m: MeshBuilder, seed: number): void {
  const ivory = hexRgb('#faf4e8');
  const cream = hexRgb('#ebe0cc');
  const wheat = hexRgb('#d1a962');
  const gold = hexRgb('#f2c15c');
  const sunlit = hexRgb('#fff4cf');
  const waterBlue = hexRgb('#23548a');
  const shoreStone = hexRgb('#baa484');

  // Smooth golden-sandstone plains dipping smoothly under the central reflection canal
  m.addTerrainGrid({
    xMin: -72,
    xMax: 72,
    zMin: -140,
    zMax: 24,
    nx: 56,
    nz: 48,
    heightFn: (x, z) => {
      const ax = Math.abs(x);
      if (ax < 6.4) {
        const dip = Math.max(0, 1 - (ax / 6.4) ** 2);
        return -7.2 - dip * 1.4;
      }
      const bank = Math.min(2.0, (ax - 6.4) * 0.62);
      const t1 = Math.max(0, Math.min(2.5, (ax - 16) * 0.42));
      const t2 = Math.max(0, Math.min(4.2, (ax - 29) * 0.4));
      const ridge = Math.sin(x * 0.11 + z * 0.08) * 0.6 + Math.cos(x * 0.07 - z * 0.11) * 0.45;
      const farRise = z < -78 ? (-78 - z) * 0.12 : 0;
      return -6.5 + bank + t1 + t2 + ridge + farRise;
    },
    colorFn: (x, _z, h, slope) => {
      const ax = Math.abs(x);
      if (ax < 7.2) return { color: shoreStone, emissive: 0 };
      const k = Math.max(0, Math.min(1, (h + 5.5) / 11));
      const base = mixRgb(cream, wheat, k * 0.65);
      return { color: slope > 0.7 ? mixRgb(base, shoreStone, 0.32) : base, emissive: 0 };
    },
    mat: MAT_ORGANIC,
  });

  // Smooth reflection canal framed by carved marble quay curbs
  m.addLiquidSheet({
    xMin: -7.5,
    xMax: 7.5,
    zMin: -136,
    zMax: 24,
    y: -6.4,
    nx: 16,
    nz: 48,
    colorFn: (x) => {
      const edge = Math.min(1, Math.abs(x) / 6.6);
      return { color: mixRgb(waterBlue, hexRgb('#15355c'), edge * 0.48), emissive: 0.05 };
    },
    mat: MAT_WATER,
  });

  for (const side of [-1, 1] as const) {
    m.addBox({ center: [side * 7.2, -5.8, -56], size: [1.6, 1.3, 156], color: ivory, topColor: gold });

    // Classical arched colonnade arcade flanking the canal
    const colX = side * 15.4;
    for (let i = 0; i < 6; i++) {
      const cz = -16 - i * 10.5;
      m.addBox({ center: [colX, -4.4, cz], size: [1.8, 0.9, 1.8], color: cream });
      m.addPrism({
        base: [colX, -3.95, cz],
        height: 5.2,
        radiusBottom: 0.6,
        radiusTop: 0.5,
        sides: 12,
        fluted: true,
        color: ivory,
      });
      m.addBox({ center: [colX, 1.5, cz], size: [1.55, 0.55, 1.55], color: gold, emissive: 0.16 });
      if (i < 5) {
        m.addArch({
          center: [colX, 1.7, cz - 5.25],
          span: 10.5,
          height: 2.3,
          thickness: 0.65,
          depth: 1.05,
          segments: 14,
          yaw: Math.PI * 0.5,
          color: ivory,
          innerColor: gold,
        });
      }
    }
  }

  // Sunlit marble basilicas & domed sanctum pavilions framing left & right
  addSunlitBasilica(m, [-25, -2.5, -28], 5.6, 13.0, ivory, cream, gold, sunlit);
  addSunlitBasilica(m, [26, -2.5, -32], 5.8, 13.5, ivory, cream, gold, sunlit);
  addSunlitBasilica(m, [-35, -0.5, -60], 7.0, 18.5, ivory, cream, gold, sunlit);
  addSunlitBasilica(m, [36, -0.5, -64], 7.0, 18.0, ivory, cream, gold, sunlit);

  // Midground temple plazas supporting classical solar flame-altars
  for (const [tx, tz] of [
    [-19.5, -24],
    [20.5, -26],
  ] as const) {
    m.addBox({ center: [tx, -3.6, tz], size: [6.2, 1.6, 6.2], topScale: [0.85, 0.85], color: cream, topColor: gold });
    m.addBox({ center: [tx, -2.3, tz], size: [3.8, 1.0, 3.8], color: ivory, topColor: gold });
  }

  // Grand open-sky Triumphal Horizon Arch behind DigiDice
  const hz = -92;
  addSunlitBasilica(m, [-21, 0.5, hz], 7.8, 21.5, ivory, cream, gold, sunlit);
  addSunlitBasilica(m, [21, 0.5, hz], 7.8, 21.5, ivory, cream, gold, sunlit);
  m.addArch({
    center: [0, 7.5, hz],
    span: 31,
    height: 18,
    thickness: 2.4,
    depth: 3.8,
    segments: 24,
    color: ivory,
    innerColor: gold,
  });

  // Layered sunlit marble terraces and domes along the distant horizon
  const rand = seeded(seed + 101);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const mx = i * 24 + (rand() - 0.5) * 4;
    const mz = -124 - rand() * 14;
    const mh = 12 + rand() * 8;
    m.addBox({ center: [mx, mh * 0.4, mz], size: [16, mh, 12], topScale: [0.75, 0.75], color: cream, topColor: ivory });
    m.addDome({ base: [mx, mh * 0.9, mz], radius: 5.5, height: 4.5, sides: 12, rings: 4, color: ivory, trimColor: gold });
  }
}

function emitWhiteObjects(m: MeshBuilder, t: number): void {
  const ivory = hexRgb('#fcf6eb');
  const gold = hexRgb('#f7c659');
  const sunCore = hexRgb('#fff7d6');

  // Classical sunlit solar flame-altars on midground temple plazas
  for (const [x, y, z, ph] of [
    [-19.5, -1.8, -24, 0],
    [20.5, -1.8, -26, 1.7],
  ] as const) {
    m.addPrism({ base: [x, y, z], height: 2.4, radiusBottom: 0.72, radiusTop: 0.42, sides: 8, fluted: true, color: ivory, capColor: gold });
    m.addRing3D({ center: [x, y + 2.55, z], radius: 1.05, tubeWidth: 0.35, tubeDepth: 0.25, segments: 20, color: gold, emissive: 0.3 });
    const flameH = 1.65 + Math.sin(t * 2.8 + ph) * 0.25;
    m.addPyramid({
      base: [x, y + 2.65, z],
      height: flameH,
      radius: 0.52,
      sides: 6,
      yaw: t * 0.7 + ph,
      color: sunCore,
      emissive: 1.25,
    });
  }

  // Concentric 3D golden sun-halo rings behind the open Triumphal Arch sky
  const archCenter: Vec3 = [0, 21.5, -92];
  m.addRing3D({
    center: archCenter,
    radius: 12.5,
    tubeWidth: 0.58,
    tubeDepth: 0.58,
    segments: 36,
    yaw: t * 0.22,
    pitch: Math.PI * 0.42 + Math.sin(t * 0.3) * 0.12,
    roll: t * 0.15,
    color: gold,
    emissive: 0.5,
  });
  m.addRing3D({
    center: archCenter,
    radius: 17.2,
    tubeWidth: 0.45,
    tubeDepth: 0.75,
    segments: 40,
    yaw: -t * 0.18,
    pitch: Math.PI * 0.48 - Math.cos(t * 0.25) * 0.14,
    roll: -t * 0.12,
    color: sunCore,
    emissive: 0.7,
  });
}

// =========================================================================================================================================
// 2. BLUE — Sapphire Isles (Silky ocean, stepped-rock floating archipelagos, Tolarian domes, misted cascades & armillary orreries)
// =========================================================================================================================================

const BLUE_ISLANDS: readonly {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  depth: number;
  observatory: boolean;
  waterfall: boolean;
}[] = [
  { x: -18.5, y: -0.6, z: -20, rx: 5.2, rz: 4.5, depth: 6.5, observatory: true, waterfall: false },
  { x: 19.5, y: -0.4, z: -22, rx: 5.4, rz: 4.6, depth: 6.8, observatory: true, waterfall: false },
  { x: -28.0, y: 4.8, z: -36, rx: 6.2, rz: 5.2, depth: 10.0, observatory: true, waterfall: true },
  { x: 29.0, y: 4.5, z: -38, rx: 6.0, rz: 5.0, depth: 9.8, observatory: true, waterfall: true },
  { x: -15.5, y: -2.6, z: -44, rx: 4.2, rz: 3.8, depth: 5.5, observatory: false, waterfall: false },
  { x: 16.5, y: -2.2, z: -46, rx: 4.4, rz: 3.8, depth: 5.8, observatory: false, waterfall: false },
  { x: -38.0, y: 10.8, z: -58, rx: 7.4, rz: 6.0, depth: 12.0, observatory: true, waterfall: true },
  { x: 39.0, y: 10.2, z: -60, rx: 7.2, rz: 5.8, depth: 11.5, observatory: true, waterfall: false },
  { x: -22.5, y: 13.6, z: -74, rx: 6.2, rz: 5.2, depth: 10.8, observatory: true, waterfall: false },
  { x: 23.5, y: 13.8, z: -76, rx: 6.4, rz: 5.4, depth: 11.0, observatory: true, waterfall: false },
  { x: -13.5, y: 16.2, z: -98, rx: 8.0, rz: 6.8, depth: 14.0, observatory: true, waterfall: false },
  { x: 14.5, y: 15.8, z: -102, rx: 7.8, rz: 6.6, depth: 13.5, observatory: true, waterfall: false },
];

function buildBlueWorld(m: MeshBuilder, seed: number): void {
  const seaDeep = hexRgb('#051b38');
  const seaMid = hexRgb('#0d3b66');
  const islandTop = hexRgb('#2e5685');
  const basalt = hexRgb('#152847');
  const marbleBlue = hexRgb('#87bce6');
  const cyanCore = hexRgb('#7ceaff');

  m.addLiquidSheet({
    xMin: -78,
    xMax: 78,
    zMin: -140,
    zMax: 24,
    y: -10.8,
    nx: 40,
    nz: 40,
    colorFn: (x, z) => {
      const trench = Math.exp(-((x * 0.08) ** 2)) * 0.25 + 0.12 * Math.sin(z * 0.05 + x * 0.04);
      return { color: mixRgb(seaDeep, seaMid, Math.max(0, Math.min(1, 0.35 + trench))), emissive: 0.06 };
    },
    mat: MAT_WATER,
  });

  BLUE_ISLANDS.forEach((isl, idx) => {
    m.addFloatingIsland({
      center: [isl.x, isl.y, isl.z],
      rx: isl.rx,
      rz: isl.rz,
      topHeight: 1.4,
      undersideDepth: isl.depth,
      sides: 12,
      seed: seed + idx * 31,
      topColor: islandTop,
      rockColor: basalt,
      crystalColor: cyanCore,
      emissiveCrystal: 0.95,
    });

    if (isl.observatory) {
      const h = idx < 2 ? 3.2 : 4.6 + (idx % 3) * 1.6;
      const baseY = isl.y + 1.4;
      m.addBox({
        center: [isl.x, baseY + 0.6, isl.z],
        size: [isl.rx * 0.76, 1.2, isl.rz * 0.76],
        topScale: [0.85, 0.85],
        color: marbleBlue,
      });
      m.addPrism({
        base: [isl.x, baseY + 1.2, isl.z],
        height: h,
        radiusBottom: isl.rx * 0.23,
        radiusTop: isl.rx * 0.16,
        sides: 8,
        twist: (idx % 2 === 0 ? 1 : -1) * 0.45,
        color: marbleBlue,
        capColor: cyanCore,
      });
      m.addDome({
        base: [isl.x, baseY + 1.2 + h, isl.z],
        radius: isl.rx * 0.22,
        height: isl.rx * 0.24,
        sides: 12,
        rings: 4,
        color: marbleBlue,
        trimColor: cyanCore,
        emissive: 0.32,
      });
      m.addPyramid({
        base: [isl.x, baseY + 1.2 + h + isl.rx * 0.2, isl.z],
        height: 1.5,
        radius: isl.rx * 0.05,
        sides: 4,
        color: cyanCore,
        emissive: 0.85,
      });
    }
  });

  // Curved sky-aqueduct bridges linking outer archipelagos
  for (const [center, span, height, yaw] of [
    [[-23.5, 2.2, -28], 14, 5.2, 0.7],
    [[24.5, 2.4, -30], 14, 5.2, -0.72],
    [[-33, 8.2, -47], 15, 6.0, 0.6],
    [[34, 7.8, -49], 14, 5.8, -0.62],
  ] as const) {
    m.addArch({
      center,
      span,
      height,
      thickness: 0.8,
      depth: 1.5,
      segments: 18,
      yaw,
      color: marbleBlue,
      innerColor: cyanCore,
      emissive: 0.18,
    });
  }
}

function emitBlueObjects(m: MeshBuilder, t: number): void {
  const silver = hexRgb('#bad8f2');
  const cyanGlow = hexRgb('#6be8ff');
  const waterFoam = hexRgb('#b8f6ff');
  const waterCore = hexRgb('#25a8eb');

  // Twin Chronomancer Armillary Orreries framed cleanly in midground openings
  for (const [center, rad, dir] of [
    [[-17.5, 6.2, -36], 3.8, 1.0],
    [[18.5, 5.8, -40], 3.3, -1.2],
  ] as const) {
    m.addOctahedron({
      center,
      rx: rad * 0.24,
      ry: rad * 0.35,
      rz: rad * 0.24,
      yaw: t * 1.1 * dir,
      color: cyanGlow,
      emissive: 1.35,
    });
    m.addRing3D({
      center,
      radius: rad * 0.62,
      tubeWidth: 0.24,
      tubeDepth: 0.24,
      segments: 24,
      yaw: t * 0.8 * dir,
      pitch: 0.65 + t * 0.45 * dir,
      color: silver,
      emissive: 0.35,
    });
    m.addRing3D({
      center,
      radius: rad * 0.9,
      tubeWidth: 0.25,
      tubeDepth: 0.22,
      segments: 28,
      yaw: -t * 0.55 * dir,
      pitch: 1.1,
      roll: t * 0.6 * dir,
      color: cyanGlow,
      emissive: 0.62,
    });
  }

  // Midground island cascades terminating in glowing splash rings at sea level
  BLUE_ISLANDS.forEach((isl, idx) => {
    if (!isl.waterfall) return;
    const startX = isl.x + (isl.x < 0 ? isl.rx * 0.58 : -isl.rx * 0.58);
    const startY = isl.y + 0.3;
    const startZ = isl.z + isl.rz * 0.32;
    const pts: Vec3[] = [];
    const radii: number[] = [];
    const segs = 12;
    const drop = Math.max(8, startY + 10.7);
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const wave = Math.sin(t * 3.8 - u * 6.5 + idx) * 0.24 * u;
      pts.push([startX + wave, startY - u * drop, startZ + u * 1.8]);
      radii.push(0.58 * (1 - u * 0.32));
    }
    m.addSpineTube(
      pts,
      radii,
      7,
      (s) => ({
        color: mixRgb(waterFoam, waterCore, s / segs),
        emissive: 0.55 + 0.12 * Math.sin(t * 4.2 - s),
      }),
      [0, 1, 0],
      MAT_WATER,
    );
    const splashRad = 1.4 + ((t * 1.4 + idx) % 1.4) * 1.6;
    m.addRing3D({
      center: [startX, -10.55, startZ + 1.8],
      radius: splashRad,
      tubeWidth: 0.28,
      tubeDepth: 0.1,
      segments: 20,
      color: waterFoam,
      emissive: 0.65 * Math.max(0.15, 1 - (splashRad - 1.4) / 2.2),
    });
  });

  // Distant ocean channel mana beacons
  for (let i = 0; i < 6; i++) {
    const bx = (i % 2 === 0 ? -1 : 1) * (14.5 + (i % 3) * 4.5);
    const bz = -28 - i * 10;
    const by = -9.2 + Math.sin(t * 1.6 + i * 1.1) * 0.4;
    m.addOctahedron({
      center: [bx, by, bz],
      rx: 0.4,
      ry: 0.72,
      rz: 0.4,
      yaw: t * 0.9 + i,
      color: cyanGlow,
      emissive: 1.15,
    });
  }
}

// =========================================================================================================================================
// 3. BLACK — Eclipsed Mire (Obsidian mirror bog, creeping mist, gnarled trees, hanging soul-lanterns & Gothic cathedral spires)
// =========================================================================================================================================

function addGothicSpireCluster(m: MeshBuilder, base: Vec3, width: number, height: number, obsidian: RGB, slate: RGB, violet: RGB): void {
  const [x, y, z] = base;
  m.addBox({ center: [x, y + 1.5, z], size: [width * 1.3, 3.0, width * 1.3], topScale: [0.86, 0.86], color: slate });
  m.addBox({ center: [x, y + 3.0 + height * 0.48, z], size: [width, height * 0.96, width], topScale: [0.76, 0.76], color: obsidian });
  m.addArch({
    center: [x, y + 3.4, z + width * 0.46],
    span: width * 0.36,
    height: height * 0.46,
    thickness: width * 0.08,
    depth: 0.45,
    segments: 16,
    pointed: true,
    color: slate,
    innerColor: violet,
    emissive: 0.3,
  });
  m.addBox({
    center: [x, y + 3.4 + height * 0.22, z + width * 0.44],
    size: [width * 0.2, height * 0.38, 0.2],
    color: violet,
    emissive: 1.05,
  });
  const topY = y + 3.0 + height * 0.96;
  m.addPyramid({ base: [x, topY, z], height: height * 0.62, radius: width * 0.48, sides: 6, color: slate });
  for (const [ox, oz] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ] as const) {
    m.addPyramid({
      base: [x + ox * width, topY - 1.2, z + oz * width],
      height: height * 0.28,
      radius: width * 0.16,
      sides: 4,
      color: slate,
    });
  }
}

function buildBlackWorld(m: MeshBuilder, seed: number): void {
  const obsidian = hexRgb('#151021');
  const wetSlate = hexRgb('#271f3b');
  const bogWater = hexRgb('#0d1226');
  const necroViolet = hexRgb('#a855ff');
  const ashBone = hexRgb('#5d516e');
  const deadwood = hexRgb('#241c2c');

  // Contoured dark mire terrain with sunken central causeway
  m.addTerrainGrid({
    xMin: -72,
    xMax: 72,
    zMin: -140,
    zMax: 24,
    nx: 56,
    nz: 48,
    heightFn: (x, z) => {
      const causewayCenter = Math.sin(z * 0.05) * 1.6;
      const distCauseway = Math.abs(x - causewayCenter);
      if (distCauseway < 2.6 && z < -8) return -6.65;
      const shore = Math.max(0, (Math.abs(x) - 12.5) * 0.34);
      const mound = Math.sin(x * 0.17 + z * 0.14) * 1.1 + Math.cos(x * 0.11 - z * 0.2) * 0.75;
      const farRise = z < -78 ? (-78 - z) * 0.1 : 0;
      return -8.4 + shore + mound * 0.78 + farRise;
    },
    colorFn: (x, z, h) => {
      const causewayCenter = Math.sin(z * 0.05) * 1.6;
      if (Math.abs(x - causewayCenter) < 2.6 && z < -8) {
        const paver = Math.sin(z * 0.9) > 0.72;
        return { color: paver ? ashBone : wetSlate, emissive: 0 };
      }
      const k = Math.max(0, Math.min(1, (h + 8.5) / 8));
      return { color: mixRgb(obsidian, wetSlate, k), emissive: 0 };
    },
    mat: MAT_ORGANIC,
  });

  // Mirror-still obsidian bog water surface reflecting eclipse & violet twilight
  m.addLiquidSheet({
    xMin: -70,
    xMax: 70,
    zMin: -136,
    zMax: 24,
    y: -7.0,
    nx: 36,
    nz: 36,
    colorFn: (x, z) => {
      const poolGlow = Math.exp(-((Math.abs(x) - 9) ** 2) * 0.035) * (0.5 + 0.5 * Math.sin(z * 0.08));
      return { color: mixRgb(bogWater, hexRgb('#173242'), poolGlow * 0.5), emissive: poolGlow * 0.14 };
    },
    mat: MAT_WATER,
  });

  // Flanking Gothic spire clusters along the mire
  for (const [cx, cy, cz, h] of [
    [-25.5, -4.5, -32, 14.5],
    [25.5, -4.5, -34, 17.5],
    [-35, -2.5, -62, 23],
    [36, -2.5, -64, 23],
    [-25, -1.5, -94, 27],
    [24, -1.5, -94, 27],
  ] as const) {
    addGothicSpireCluster(m, [cx, cy, cz], 5.2, h, obsidian, wetSlate, necroViolet);
  }

  // Far pointed Gothic arches spanning behind DigiDice
  for (const [az, span, h] of [
    [-64, 25, 17.5],
    [-94, 30, 20.5],
  ] as const) {
    m.addArch({
      center: [0, -6.2, az],
      span,
      height: h,
      thickness: 1.25,
      depth: 2.0,
      segments: 24,
      pointed: true,
      color: wetSlate,
      innerColor: necroViolet,
      emissive: 0.14,
    });
  }

  // Gnarled curving multi-fork deadwood trees along the outer mire banks
  const rand = seeded(seed + 303);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (17.0 + (i % 3) * 4.5 + rand() * 2);
    const tz = -16 - i * 10.5;
    const lean = -side * (2.0 + rand() * 1.1);
    const trunk: Vec3[] = [
      [tx, -6.8, tz],
      [tx + lean * 0.2, -3.8, tz],
      [tx + lean * 0.55, -0.5, tz - 0.5],
      [tx + lean * 1.1, 2.8, tz - 0.9],
      [tx + lean * 1.65, 5.4, tz - 0.3],
      [tx + lean * 2.15, 7.2, tz + 0.3],
    ];
    m.addSpineTube(trunk, [0.82, 0.54, 0.34, 0.2, 0.08, 0.02], 6, () => ({ color: deadwood, emissive: 0 }), [0, 1, 0], MAT_ORGANIC);
    const b1: Vec3 = [tx + lean * 0.05, 4.4, tz + 1.4];
    m.addSpineTube(
      [trunk[2]!, [tx + lean * 0.3, 2.4, tz + 0.9], b1, [b1[0] - side * 1.1, 6.0, tz + 2.0]],
      [0.24, 0.14, 0.06, 0.015],
      5,
      () => ({ color: deadwood, emissive: 0 }),
      [0, 1, 0],
      MAT_ORGANIC,
    );
  }
}

function emitBlackObjects(m: MeshBuilder, t: number): void {
  const iron = hexRgb('#3a2e4d');
  const soulViolet = hexRgb('#c77dff');
  const soulTeal = hexRgb('#5cffd8');
  const obsidian = hexRgb('#1a1229');

  // 4 hanging wrought-iron soul-lanterns swinging gently from outer gnarled boughs
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const pivotX = side * (16.2 + (i >= 2 ? 2.5 : 0));
    const pivotY = 4.0;
    const pivotZ = -18 - i * 11;
    const swing = Math.sin(t * 1.6 + i * 1.2) * 0.2;
    const dropLen = 2.5;
    const lx = pivotX + Math.sin(swing) * dropLen;
    const ly = pivotY - Math.cos(swing) * dropLen;

    m.addSpineTube(
      [
        [pivotX, pivotY, pivotZ],
        [lx, ly + 0.45, pivotZ],
      ],
      [0.06, 0.06],
      4,
      () => ({ color: iron, emissive: 0 }),
    );
    const coreCol = i % 2 === 0 ? soulViolet : soulTeal;
    m.addBox({ center: [lx, ly, pivotZ], size: [0.72, 0.9, 0.72], roll: swing, color: iron });
    m.addOctahedron({ center: [lx, ly, pivotZ], rx: 0.3, ry: 0.45, rz: 0.3, yaw: t + i, roll: swing, color: coreCol, emissive: 1.35 });
  }

  // Hovering fractured obsidian obelisks along the outer flanks
  for (const [ox, oy, oz, idx] of [
    [-16.5, -4.6, -26, 0],
    [17.0, -4.6, -28, 1],
    [-20.0, -3.5, -50, 2],
    [20.5, -3.5, -52, 3],
  ] as const) {
    m.addBox({ center: [ox, oy + 1.0, oz], size: [1.7, 2.0, 1.7], topScale: [0.78, 0.78], color: obsidian });
    const floatY = oy + 3.8 + Math.sin(t * 1.15 + idx * 1.4) * 0.5;
    m.addOctahedron({ center: [ox, oy + 2.4, oz], rx: 0.34, ry: 0.5, rz: 0.34, yaw: t * 1.3, color: soulViolet, emissive: 1.15 });
    m.addPyramid({
      base: [ox, floatY, oz],
      height: 4.2,
      radius: 0.9,
      sides: 4,
      yaw: t * 0.35 + idx,
      color: obsidian,
    });
  }
}

// =========================================================================================================================================
// 4. RED — Volcanic Peaks (Smooth canyons, ridged fissure magma river, cliff-anchored Sky-Forges & craggy caldera ridges)
// =========================================================================================================================================

function buildRedWorld(m: MeshBuilder, seed: number): void {
  const basalt = hexRgb('#26181a');
  const scorched = hexRgb('#4a231e');
  const iron = hexRgb('#75584c');
  const lavaBright = hexRgb('#ffaa26');
  const lavaDeep = hexRgb('#d93814');
  const copper = hexRgb('#e08444');

  m.addTerrainGrid({
    xMin: -72,
    xMax: 72,
    zMin: -140,
    zMax: 24,
    nx: 56,
    nz: 48,
    heightFn: (x, z) => {
      const meander = Math.sin(z * 0.045) * 2.1;
      const dist = Math.abs(x - meander);
      if (dist < 4.6) return -10.4;
      const wall = Math.min(20, Math.pow(dist - 4.6, 1.06) * 0.62);
      const crag = Math.sin(x * 0.16 + z * 0.13) * 1.9 + Math.cos(x * 0.09 - z * 0.17) * 1.4;
      const fgTrim = z > -14 ? Math.max(0.32, 1 - (z + 14) / 48) : 1;
      const farCaldera = z < -78 ? (-78 - z) * 0.2 : 0;
      return -9.4 + (wall + crag) * fgTrim + farCaldera;
    },
    colorFn: (x, z, h) => {
      const meander = Math.sin(z * 0.045) * 2.1;
      const dist = Math.abs(x - meander);
      if (dist < 6.3 && h < -6.8) {
        const rim = Math.max(0, 1 - (dist - 4.6) / 1.7);
        return { color: mixRgb(scorched, lavaDeep, rim * 0.72), emissive: rim * 0.55 };
      }
      const k = Math.max(0, Math.min(1, (h + 8) / 16));
      return { color: mixRgb(scorched, basalt, k), emissive: 0 };
    },
    mat: MAT_ORGANIC,
  });

  m.addLiquidSheet({
    xMin: -9.5,
    xMax: 9.5,
    zMin: -136,
    zMax: 24,
    y: -9.2,
    nx: 18,
    nz: 48,
    colorFn: (x, z) => {
      const meander = Math.sin(z * 0.045) * 2.1;
      const d = Math.min(1, Math.abs(x - meander) / 5.2);
      return { color: mixRgb(lavaBright, lavaDeep, d * 0.85), emissive: 1.55 - d * 0.55 };
    },
    mat: MAT_MAGMA,
  });

  const rand = seeded(seed + 505);
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (15.5 + (i % 4) * 5.2 + rand() * 3);
    const bz = -16 - i * 5.8;
    const bh = 7 + (i % 4) * 3.2 + rand() * 3;
    m.addPrism({
      base: [bx, -6.5, bz],
      height: bh,
      radiusBottom: 1.85 + rand() * 0.85,
      radiusTop: 1.4 + rand() * 0.65,
      sides: 6,
      color: i % 3 === 0 ? scorched : basalt,
      capColor: iron,
    });
  }

  // Craggy multi-peak caldera mountain clusters
  for (const [px, pz, rad, ph] of [
    [-42, -96, 15, 38],
    [43, -98, 15, 40],
    [-23, -118, 17, 42],
    [25, -120, 17, 40],
    [0, -132, 20, 44],
  ] as const) {
    m.addPyramid({ base: [px, -4, pz], height: ph, radius: rad, sides: 7, yaw: 0.4, color: scorched, mat: MAT_ORGANIC });
    m.addPyramid({ base: [px - rad * 0.45, -4, pz + 4], height: ph * 0.72, radius: rad * 0.62, sides: 6, yaw: 1.1, color: basalt, mat: MAT_ORGANIC });
    m.addPyramid({ base: [px + rad * 0.42, -4, pz + 3], height: ph * 0.64, radius: rad * 0.58, sides: 5, yaw: 2.0, color: scorched, mat: MAT_ORGANIC });
  }

  // Cliff-anchored Sky-Forge bastions with recessed crucible vents
  for (const [fx, fy, fz] of [
    [-20.5, -2.4, -26],
    [21.0, -2.2, -28],
    [-25.0, 2.2, -52],
    [25.5, 2.0, -54],
  ] as const) {
    // Solid cliff anchor plinth & stepped bastion walls
    m.addBox({ center: [fx, fy - 1.5, fz], size: [9.5, 6.0, 8.2], topScale: [0.88, 0.88], color: scorched });
    m.addBox({ center: [fx, fy + 2.0, fz], size: [7.2, 5.2, 6.4], topScale: [0.82, 0.82], color: basalt, topColor: iron });
    // Arched crucible vent recessed on the inner bastion wall
    m.addArch({
      center: [fx + (fx < 0 ? 3.55 : -3.55), fy + 0.3, fz],
      span: 2.6,
      height: 2.8,
      thickness: 0.5,
      depth: 0.8,
      segments: 12,
      yaw: Math.PI * 0.5,
      color: iron,
      innerColor: lavaBright,
    });
    m.addBox({ center: [fx + (fx < 0 ? 3.5 : -3.5), fy + 1.1, fz], size: [0.35, 1.8, 1.8], color: lavaBright, emissive: 1.35 });
    m.addPrism({ base: [fx, fy + 4.6, fz], height: 7.4, radiusBottom: 0.9, radiusTop: 0.32, sides: 6, color: iron });
    m.addOctahedron({ center: [fx, fy + 12.5, fz], rx: 0.72, ry: 1.05, rz: 0.72, color: copper, emissive: 0.95 });
  }

  // Monumental spanning magma viaducts crossing the central gorge
  for (const [vz, vy, span] of [
    [-58, 4.5, 38],
    [-86, 8.0, 44],
  ] as const) {
    m.addArch({
      center: [0, vy - 7, vz],
      span,
      height: 11,
      thickness: 2.0,
      depth: 3.2,
      segments: 20,
      color: basalt,
      innerColor: scorched,
    });
    m.addBox({ center: [0, vy + 5.0, vz], size: [span + 6, 1.5, 3.4], color: iron });
    m.addBox({ center: [0, vy + 5.85, vz], size: [span + 5, 0.4, 1.8], color: lavaBright, emissive: 1.3 });
  }
}

function emitRedObjects(m: MeshBuilder, t: number): void {
  const bronzeIron = hexRgb('#99735e');
  const lavaCore = hexRgb('#ffcf4a');
  const lavaRed = hexRgb('#ff4e1a');
  const obsidian = hexRgb('#2a1819');
  const boltWhite = hexRgb('#fff1c7');

  // Prominent counter-rotating bronze-iron toothed forge-wheels clearly anchored onto the flanking Sky-Forge bastions
  for (const [center, rad, dir, yaw] of [
    [[-16.4, -0.4, -26], 3.8, 1, 0.95],
    [[16.9, -0.2, -28], 4.0, -1, -0.95],
    [[-20.8, 3.8, -52], 4.5, -1, 0.85],
    [[21.3, 3.6, -54], 4.4, 1, -0.85],
  ] as const) {
    m.addRing3D({
      center,
      radius: rad,
      tubeWidth: 0.85,
      tubeDepth: 1.0,
      segments: 24,
      yaw,
      roll: t * 0.55 * dir,
      color: bronzeIron,
      teeth: 10,
      toothHeight: 0.78,
    });
    m.addOctahedron({ center, rx: 0.85, ry: 0.85, rz: 0.85, yaw: t * dir, color: lavaCore, emissive: 1.4 });
  }

  for (const [fx, fz, topY] of [
    [-7.5, -58, 9.4],
    [7.5, -86, 12.9],
  ] as const) {
    const pts: Vec3[] = [];
    const radii: number[] = [];
    const segs = 8;
    const drop = topY + 9.2;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      pts.push([fx + Math.sin(t * 3.4 - u * 6) * 0.25 * u, topY - u * drop, fz + u * 0.8]);
      radii.push(0.55 + u * 0.3);
    }
    m.addSpineTube(
      pts,
      radii,
      6,
      (s) => ({
        color: mixRgb(lavaCore, lavaRed, (s % 2) * 0.4 + 0.15),
        emissive: 1.45,
      }),
      [0, 1, 0],
      MAT_MAGMA,
    );
  }

  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rx = side * (12.5 + (i % 2) * 4.5);
    const rz = -22 - i * 12;
    const ry = 2.6 + Math.sin(t * 1.1 + i * 1.3) * 0.8;
    m.addOctahedron({
      center: [rx, ry, rz],
      rx: 0.85,
      ry: 1.25,
      rz: 0.85,
      yaw: t * 0.4 + i,
      pitch: 0.22,
      color: obsidian,
    });
  }

  const phase = t % 3.0;
  if (phase < 0.45) {
    const pairs: readonly [Vec3, Vec3][] = [
      [
        [-20.5, 10.1, -26],
        [-25.0, 14.5, -52],
      ],
      [
        [21.0, 10.3, -28],
        [25.5, 14.3, -54],
      ],
    ];
    const [p0, p1] = pairs[Math.floor(t / 3.0) % pairs.length]!;
    const stepIdx = Math.floor(t * 16);
    const r = seeded(stepIdx * 97 + 13);
    const pts: Vec3[] = [];
    const radii: number[] = [];
    const segs = 9;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const jit = s === 0 || s === segs ? 0 : 2.3;
      pts.push([
        p0[0] + (p1[0] - p0[0]) * u + (r() - 0.5) * jit,
        p0[1] + (p1[1] - p0[1]) * u + (r() - 0.5) * jit,
        p0[2] + (p1[2] - p0[2]) * u + (r() - 0.5) * jit,
      ]);
      radii.push(s === 0 || s === segs ? 0.14 : 0.25);
    }
    m.addSpineTube(pts, radii, 4, () => ({ color: boltWhite, emissive: 2.1 }));
  }
}

// =========================================================================================================================================
// 5. GREEN — Ancient Canopy (Lush uneven multi-lobe World-Tree boughs, draping moss curtains, tranquil jade stream & recessed rune stones)
// =========================================================================================================================================

const GREEN_LANTERN_ANCHORS: Vec3[] = [];

function addWorldTree(m: MeshBuilder, tx: number, tz: number, rad: number, h: number, idx: number, collectLanterns: boolean): void {
  const bark = hexRgb('#442d1d');
  const canopyBottom = hexRgb('#154d29');
  const canopyTop = hexRgb('#58c45a');
  const mossDrape = hexRgb('#2e6e3c');
  const baseY = -5.8;

  const lean = (tx < 0 ? 1 : -1) * 1.1;
  const trunkPts: Vec3[] = [
    [tx, baseY, tz],
    [tx + lean * 0.25, baseY + h * 0.35, tz],
    [tx + lean * 0.6, baseY + h * 0.72, tz - 0.3],
    [tx + lean * 0.95, baseY + h, tz - 0.5],
  ];
  m.addSpineTube(trunkPts, [rad * 1.28, rad * 0.92, rad * 0.72, rad * 0.52], 9, () => ({ color: bark, emissive: 0 }), [0, 1, 0], MAT_ORGANIC);

  for (let r = 0; r < 3; r++) {
    const ra = (idx % 2 === 0 ? -0.25 : Math.PI - 0.25) + (r - 1) * 0.75;
    const rootPts: Vec3[] = [
      [tx + Math.cos(ra) * rad * 0.75, baseY + 4.8, tz + Math.sin(ra) * rad * 0.75],
      [tx + Math.cos(ra) * (rad + 4.2), baseY + 2.1, tz + Math.sin(ra) * (rad + 4.2)],
      [tx + Math.cos(ra) * (rad + 8.2), baseY - 1.4, tz + Math.sin(ra) * (rad + 8.2)],
    ];
    m.addSpineTube(rootPts, [rad * 0.44, rad * 0.3, rad * 0.14], 6, () => ({ color: bark, emissive: 0 }), [0, 1, 0], MAT_ORGANIC);
  }

  // Asymmetric organic boughs + multi-lobed overlapping foliage crowns + hanging moss curtains
  const crownBase = trunkPts[2]!;
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + idx * 0.7 + (b % 2) * 0.22;
    const bLen = rad * (3.1 + (b % 2) * 0.75);
    const midPt: Vec3 = [crownBase[0] + Math.cos(ba) * bLen * 0.55, crownBase[1] + 2.0 + (b % 2) * 0.6, crownBase[2] + Math.sin(ba) * bLen * 0.55];
    const tipPt: Vec3 = [crownBase[0] + Math.cos(ba) * bLen, crownBase[1] + 3.0 + (b % 2) * 0.9, crownBase[2] + Math.sin(ba) * bLen];
    m.addSpineTube([crownBase, midPt, tipPt], [rad * 0.42, rad * 0.25, rad * 0.12], 6, () => ({ color: bark, emissive: 0 }), [0, 1, 0], MAT_ORGANIC);

    // Primary foliage lobe + two irregular offset side puffs for organic leaf break-up
    m.addFoliageCluster({
      center: [tipPt[0], tipPt[1] + 1.1, tipPt[2]],
      rx: rad * 2.35,
      ry: rad * 1.38,
      rz: rad * 2.25,
      topColor: canopyTop,
      bottomColor: canopyBottom,
      seed: 900 + idx * 43 + b * 17,
    });
    m.addFoliageCluster({
      center: [tipPt[0] + Math.cos(ba + 1.1) * rad * 1.4, tipPt[1] + 0.55, tipPt[2] + Math.sin(ba + 1.1) * rad * 1.4],
      rx: rad * 1.55,
      ry: rad * 0.98,
      rz: rad * 1.48,
      topColor: canopyTop,
      bottomColor: canopyBottom,
      seed: 930 + idx * 31 + b * 23,
    });

    // Soft hanging moss tendril curtain under bough midpoint
    m.addSpineTube(
      [
        midPt,
        [midPt[0] + 0.12, midPt[1] - 1.5, midPt[2]],
        [midPt[0] - 0.08, midPt[1] - 2.9, midPt[2] + 0.1],
      ],
      [0.24, 0.16, 0.04],
      5,
      () => ({ color: mossDrape, emissive: 0 }),
      [0, 1, 0],
      MAT_ORGANIC,
    );

    if (collectLanterns && Math.abs(tipPt[0]) >= 14 && (tx < 0 ? tipPt[0] > tx : tipPt[0] < tx)) {
      GREEN_LANTERN_ANCHORS.push(tipPt);
    }
  }

  m.addFoliageCluster({
    center: [trunkPts[3]![0], trunkPts[3]![1] + 1.8, trunkPts[3]![2]],
    rx: rad * 3.1,
    ry: rad * 1.85,
    rz: rad * 2.9,
    topColor: canopyTop,
    bottomColor: canopyBottom,
    seed: 950 + idx * 61,
  });
}

function buildGreenWorld(m: MeshBuilder, seed: number): void {
  GREEN_LANTERN_ANCHORS.length = 0;
  const mossDark = hexRgb('#15331e');
  const mossMid = hexRgb('#2b6333');
  const mossLit = hexRgb('#4a9145');
  const streamDeep = hexRgb('#0e4a38');
  const streamGlow = hexRgb('#219c6e');
  const granite = hexRgb('#4e6155');
  const runeJade = hexRgb('#7cffb0');

  m.addTerrainGrid({
    xMin: -72,
    xMax: 72,
    zMin: -140,
    zMax: 24,
    nx: 56,
    nz: 48,
    heightFn: (x, z) => {
      const meander = Math.sin(z * 0.05) * 2.0;
      const dist = Math.abs(x - meander);
      if (dist < 4.4) {
        const dip = Math.max(0, 1 - (dist / 4.4) ** 2);
        return -7.3 - dip * 1.3;
      }
      const bank = Math.min(2.4, (dist - 4.4) * 0.55);
      const mound = Math.min(8.5, Math.pow(Math.max(0, dist - 8), 0.92) * 0.36);
      const undul = Math.sin(x * 0.14 + z * 0.12) * 0.9 + Math.cos(x * 0.09 - z * 0.15) * 0.6;
      const farRise = z < -78 ? (-78 - z) * 0.1 : 0;
      return -7.2 + bank + mound + undul + farRise;
    },
    colorFn: (_x, _z, h) => {
      const k = Math.max(0, Math.min(1, (h + 7.2) / 10));
      return { color: mixRgb(mossDark, mixRgb(mossMid, mossLit, k), k), emissive: 0 };
    },
    mat: MAT_ORGANIC,
  });

  m.addLiquidSheet({
    xMin: -8.5,
    xMax: 8.5,
    zMin: -136,
    zMax: 24,
    y: -7.0,
    nx: 18,
    nz: 48,
    colorFn: (x, z) => {
      const meander = Math.sin(z * 0.05) * 2.0;
      const d = Math.min(1, Math.abs(x - meander) / 5.0);
      return { color: mixRgb(streamGlow, streamDeep, d * 0.85), emissive: 0.24 - d * 0.12 };
    },
    mat: MAT_WATER,
  });

  const trees: readonly [number, number, number, number, boolean][] = [
    [-23, -26, 2.6, 22, true],
    [24, -28, 2.7, 23, true],
    [-34, -56, 3.4, 29, true],
    [35, -58, 3.5, 30, true],
    [-21, -88, 3.8, 33, false],
    [22, -92, 3.9, 34, false],
  ];
  trees.forEach(([tx, tz, rad, h, collect], idx) => {
    addWorldTree(m, tx, tz, rad, h, idx, collect);
  });

  // Curved Druidic Sanctuary archway on the left bank
  const archX = -19.0;
  const archZ = -26;
  m.addArch({
    center: [archX, -5.2, archZ],
    span: 7.0,
    height: 6.8,
    thickness: 1.05,
    depth: 1.3,
    segments: 18,
    yaw: 0.42,
    color: granite,
    innerColor: runeJade,
    emissive: 0.14,
  });
  m.addBox({ center: [archX, -5.0, archZ], size: [2.6, 0.9, 2.6], topScale: [0.82, 0.82], color: granite });

  // Weathered standing rune-monoliths along the right bank
  const rand = seeded(seed + 707);
  for (let i = 0; i < 4; i++) {
    const mx = 19.0 + i * 3.0;
    const mz = -24 - i * 8.0;
    const mh = 4.4 + rand() * 2.8;
    m.addBox({ center: [mx, -5.0 + mh * 0.5, mz], size: [1.45, mh, 1.15], topScale: [0.68, 0.68], yaw: -0.3 + i * 0.15, color: granite });
    m.addBox({ center: [mx, -5.0 + mh * 0.55, mz + 0.56], size: [0.22, mh * 0.34, 0.14], yaw: -0.3 + i * 0.15, color: runeJade, emissive: 0.78 });
  }
}

function emitGreenObjects(m: MeshBuilder, t: number): void {
  const petalOuter = hexRgb('#44d685');
  const petalInner = hexRgb('#a8ffd0');
  const nectar = hexRgb('#ffe885');
  const runeJade = hexRgb('#7affb2');
  const amber = hexRgb('#f2b249');
  const vineCol = hexRgb('#3b592d');

  // Blooming crystal mana-lotuses along the stream
  for (const [lx, ly, lz, sc, idx] of [
    [-2.8, -6.95, -5, 0.92, 0],
    [3.0, -6.95, -13, 1.02, 1],
    [-2.5, -6.95, -22, 0.95, 2],
    [3.2, -6.95, -31, 1.08, 3],
    [-2.2, -6.95, -42, 0.98, 4],
  ] as const) {
    const open = 0.48 + 0.36 * Math.sin(t * 0.9 + idx * 1.1);
    m.addOctahedron({ center: [lx, ly + 0.35, lz], rx: 0.38 * sc, ry: 0.48 * sc, rz: 0.38 * sc, yaw: t * 0.6, color: nectar, emissive: 1.35 });
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2 + t * 0.12;
      const tilt = 0.28 + open * 0.72;
      const px = lx + Math.cos(a) * (0.4 + open * 0.4) * sc;
      const pz = lz + Math.sin(a) * (0.4 + open * 0.4) * sc;
      const tip: Vec3 = [lx + Math.cos(a) * (0.76 + open * 1.0) * sc, ly + (1.12 - open * 0.48) * sc, lz + Math.sin(a) * (0.76 + open * 1.0) * sc];
      const sideA: Vec3 = [px - Math.sin(a) * 0.32 * sc, ly + 0.2 * tilt, pz + Math.cos(a) * 0.32 * sc];
      const sideB: Vec3 = [px + Math.sin(a) * 0.32 * sc, ly + 0.2 * tilt, pz - Math.cos(a) * 0.32 * sc];
      m.quad([lx, ly, lz], sideA, tip, sideB, p % 2 === 0 ? petalOuter : petalInner, 0.42);
    }
  }

  // Glowing Tree-Heart seed inside the left Sanctuary Arch
  const heartPos: Vec3 = [-19.0, -1.8 + Math.sin(t * 1.15) * 0.4, -26];
  m.addOctahedron({ center: heartPos, rx: 0.65, ry: 1.15, rz: 0.65, yaw: t * 0.65, color: runeJade, emissive: 1.15 });

  // Leaf-capped amber canopy blossom lanterns suspended from branch tips
  GREEN_LANTERN_ANCHORS.slice(0, 4).forEach((anchor, i) => {
    const sway = Math.sin(t * 1.05 + i * 1.3) * 0.18;
    const pod = xform([0, -1.45, 0], anchor, 0, 0, sway);
    m.addSpineTube([anchor, pod], [0.14, 0.08], 5, () => ({ color: vineCol, emissive: 0 }));
    m.addPyramid({ base: [pod[0], pod[1] + 0.32, pod[2]], height: 0.48, radius: 0.42, sides: 6, color: vineCol });
    m.addDome({ base: [pod[0], pod[1] - 0.12, pod[2]], radius: 0.34, height: 0.46, sides: 8, rings: 3, color: amber, trimColor: nectar, emissive: 0.85 });
  });
}

// =========================================================================================================================================
// Public World Entry Points
// =========================================================================================================================================

export function buildStaticWorld(plane: ManaPlaneId, seed = 2026): MeshBuilder {
  const mesh = new MeshBuilder(28672);
  switch (plane) {
    case 'W':
      buildWhiteWorld(mesh, seed);
      break;
    case 'U':
      buildBlueWorld(mesh, seed);
      break;
    case 'B':
      buildBlackWorld(mesh, seed);
      break;
    case 'R':
      buildRedWorld(mesh, seed);
      break;
    case 'G':
      buildGreenWorld(mesh, seed);
      break;
  }
  return mesh;
}

export function emitDynamicWorldObjects(mesh: MeshBuilder, plane: ManaPlaneId, t: number): void {
  switch (plane) {
    case 'W':
      emitWhiteObjects(mesh, t);
      break;
    case 'U':
      emitBlueObjects(mesh, t);
      break;
    case 'B':
      emitBlackObjects(mesh, t);
      break;
    case 'R':
      emitRedObjects(mesh, t);
      break;
    case 'G':
      emitGreenObjects(mesh, t);
      break;
  }
}

export function cameraPose(plane: ManaPlaneId, t: number, pointerX: number, pointerY: number): { eye: Vec3; target: Vec3 } {
  const env = PLANE_ENVIRONMENT[plane];
  const driftX = Math.sin(t * 0.08) * env.camDriftX + pointerX * 1.25;
  const driftY = Math.cos(t * 0.065) * env.camDriftY - pointerY * 0.55;
  const driftZ = Math.sin(t * 0.055) * 0.35;
  return {
    eye: [env.camEye[0] + driftX, env.camEye[1] + driftY, env.camEye[2] + driftZ],
    target: [env.camTarget[0] + pointerX * 0.75, env.camTarget[1] - pointerY * 0.45, env.camTarget[2]],
  };
}
