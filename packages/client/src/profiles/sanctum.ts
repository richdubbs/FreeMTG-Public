/**
 * The Arcane Sanctum template's background scene (profiles/SanctumScene.tsx): an ancient five-color mana astrolabe and carved basalt sanctum drawn on a
 * canvas behind the Home screen. Five curved arcane leylines converge from the chamber's rim toward the Home emblem; pulses of mana travel inward along
 * them and send golden spell-rings rippling outward when they reach the inner seal. Three concentric filigree brass rings counter-rotate around the
 * emblem while five faceted elemental mana crystals (sunlit ivory, sapphire aether, amethyst shadow, ruby flame and emerald wilds) orbit in a balanced
 * pentagon, trailing ribbons of colored light. Warm spellfire embers drift upward through the chamber and the view tilts gently with the pointer.
 *
 * Colors come from the profile's palette. The simulation is deterministic for a seed (no Math.random), so a still frame is always the same moment.
 */

export interface Pt {
  x: number;
  y: number;
}

function seeded(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let z = Math.imul(state ^ (state >>> 15), 1 | state);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SanctumColors {
  gilt: string;
  ember: string;
  aether: string;
  stone: string;
}

/** Five elemental mana hues (white-gold, blue-aether, violet-shadow, crimson-flame, emerald-wilds) arranged in pentagon order. */
export const MANA_GEMS: readonly { id: 'W' | 'U' | 'B' | 'R' | 'G'; core: string; glow: string }[] = [
  { id: 'W', core: '#fff4cc', glow: '#f5d98e' },
  { id: 'U', core: '#b8e4ff', glow: '#4aa8ff' },
  { id: 'B', core: '#dec4ff', glow: '#9d68ff' },
  { id: 'R', core: '#ffc2ad', glow: '#ff5d38' },
  { id: 'G', core: '#bbf7d2', glow: '#3fd47c' },
];

export interface GemOrbit {
  index: number;
  angle: number;
  trail: Pt[];
}

export interface LeyPulse {
  /** Which of the five leyline conduits (0..4) carries this surge. */
  line: number;
  /** Progress from outer chamber (0) to inner astrolabe seal (1). */
  k: number;
  speed: number;
}

export interface SpellRing {
  age: number;
  life: number;
  color: string;
}

export interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  total: number;
  sway: number;
  phase: number;
  color: string;
  z: number;
}

export interface Dust {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  warm: boolean;
}

export interface Leyline {
  pts: Pt[];
  color: string;
}

export interface SanctumSceneState {
  w: number;
  h: number;
  t: number;
  center: Pt;
  outerTurn: number;
  midTurn: number;
  innerTurn: number;
  gems: GemOrbit[];
  leylines: Leyline[];
  pulses: LeyPulse[];
  nextPulse: number;
  rings: SpellRing[];
  embers: Ember[];
  dust: Dust[];
  emberClock: number;
  pointer: Pt;
  view: Pt;
  seed: number;
  rand: () => number;
}

const TAU = Math.PI * 2;
const MAX_EMBERS = 68;
const DUST_COUNT = 44;
const TRAIL_LEN = 18;
const LEY_STEPS = 28;

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function mixHex(a: string, b: string, k: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  const t = Math.max(0, Math.min(1, k));
  const ch = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`;
}

/** Radius of the astrolabe's main gem orbit in pixels for the current canvas size. */
export function astrolabeRadius(s: Pick<SanctumSceneState, 'w' | 'h'>): number {
  return Math.max(96, Math.min(s.w, s.h) * 0.225);
}

/** Builds the five curved leyline paths from the chamber edges into the astrolabe ring. */
function buildLeylines(s: SanctumSceneState): void {
  const cx = s.center.x * s.w;
  const cy = s.center.y * s.h;
  const rad = astrolabeRadius(s);
  const reach = Math.hypot(s.w, s.h) * 0.68;
  s.leylines = MANA_GEMS.map((gem, i) => {
    const baseAngle = -Math.PI / 2 + (i * TAU) / 5;
    const pts: Pt[] = [];
    for (let step = 0; step <= LEY_STEPS; step++) {
      const u = step / LEY_STEPS;
      // Curve gently spirals as it approaches the inner seal.
      const dist = reach * (1 - u) + rad * 1.12 * u;
      const bend = 0.26 * Math.sin(u * Math.PI) * (i % 2 === 0 ? 1 : -1);
      const a = baseAngle + bend;
      pts.push({ x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist });
    }
    return { pts, color: gem.glow };
  });
}

function placeDust(s: SanctumSceneState): void {
  const r = seeded(s.seed * 19 + 11);
  s.dust = Array.from({ length: DUST_COUNT }, () => ({
    x: r() * s.w,
    y: r() * s.h * 0.88,
    size: 0.8 + r() * 1.5,
    phase: r() * TAU,
    speed: 0.45 + r() * 0.85,
    warm: r() < 0.68,
  }));
}

function spawnEmber(s: SanctumSceneState, prewarm = false): void {
  if (s.embers.length >= MAX_EMBERS) return;
  const cx = s.center.x * s.w;
  const cy = s.center.y * s.h;
  const rad = astrolabeRadius(s);
  const nearRing = s.rand() < 0.58;
  let x: number;
  let y: number;
  if (nearRing) {
    const a = s.rand() * TAU;
    const rr = rad * (0.65 + s.rand() * 0.72);
    x = cx + Math.cos(a) * rr;
    y = cy + Math.sin(a) * rr;
  } else {
    x = s.rand() * s.w;
    y = s.h * (0.55 + s.rand() * 0.5);
  }
  const total = 4.2 + s.rand() * 4.6;
  const pick = s.rand();
  const gemColor = MANA_GEMS[Math.floor(s.rand() * MANA_GEMS.length)]!.glow;
  const color = pick < 0.48 ? 'gilt' : pick < 0.78 ? 'ember' : gemColor;
  const z = 0.25 + s.rand() * 0.75;
  const life = prewarm ? s.rand() * total : 0;
  s.embers.push({
    x,
    y: prewarm ? y - life * (10 + z * 18) : y,
    vx: (s.rand() - 0.5) * 7,
    vy: -(11 + s.rand() * 19) * (0.55 + z * 0.65),
    size: (1.2 + s.rand() * 2.2) * (0.7 + z * 0.5),
    life,
    total,
    sway: 6 + s.rand() * 14,
    phase: s.rand() * TAU,
    color,
    z,
  });
}

function gemPosition(s: SanctumSceneState, index: number): Pt {
  const cx = s.center.x * s.w;
  const cy = s.center.y * s.h;
  const rad = astrolabeRadius(s);
  const a = s.gems[index]!.angle;
  return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad };
}

export function createSanctum(w: number, h: number, seed = 2026, center: Pt = { x: 0.5, y: 0.33 }): SanctumSceneState {
  const rand = seeded(seed);
  const s: SanctumSceneState = {
    w,
    h,
    t: 0,
    center,
    outerTurn: 0.18,
    midTurn: -0.42,
    innerTurn: 0.75,
    gems: MANA_GEMS.map((_, index) => ({
      index,
      angle: -Math.PI / 2 + (index * TAU) / 5,
      trail: [],
    })),
    leylines: [],
    pulses: [],
    nextPulse: 0.65,
    rings: [{ age: 1.4, life: 5.2, color: MANA_GEMS[0]!.glow }],
    embers: [],
    dust: [],
    emberClock: 0,
    pointer: { x: 0, y: 0 },
    view: { x: 0, y: 0 },
    seed,
    rand,
  };
  buildLeylines(s);
  placeDust(s);
  s.gems.forEach((g, i) => {
    const p = gemPosition(s, i);
    g.trail = Array.from({ length: 6 }, () => ({ ...p }));
  });
  for (let i = 0; i < 42; i++) spawnEmber(s, true);
  return s;
}

export function resizeSanctum(s: SanctumSceneState, w: number, h: number, center: Pt = s.center): void {
  s.w = w;
  s.h = h;
  s.center = center;
  buildLeylines(s);
  placeDust(s);
  s.gems.forEach((g, i) => {
    const p = gemPosition(s, i);
    g.trail = [p];
  });
}

export function stepSanctum(s: SanctumSceneState, dt: number): void {
  if (dt <= 0) return;
  s.t += dt;

  // Smooth parallax follow toward the pointer.
  const follow = 1 - Math.exp(-dt * 3.4);
  s.view.x += (s.pointer.x - s.view.x) * follow;
  s.view.y += (s.pointer.y - s.view.y) * follow;

  // Counter-rotating brass astrolabe rings.
  s.outerTurn = (s.outerTurn + dt * 0.048) % TAU;
  s.midTurn = (s.midTurn - dt * 0.078) % TAU;
  s.innerTurn = (s.innerTurn + dt * 0.125) % TAU;

  // Five orbiting mana crystals and their luminous ribbons.
  const orbitSpeed = 0.21;
  s.gems.forEach((g, i) => {
    g.angle = (g.angle + dt * orbitSpeed) % TAU;
    const pos = gemPosition(s, i);
    const head = g.trail[0];
    if (!head || Math.hypot(pos.x - head.x, pos.y - head.y) >= 2.2) {
      g.trail.unshift(pos);
      if (g.trail.length > TRAIL_LEN) g.trail.length = TRAIL_LEN;
    }
  });

  // Leyline mana surges travelling inward; arrival sends a spell ring outward.
  s.nextPulse -= dt;
  if (s.nextPulse <= 0 && s.pulses.length < 3) {
    const line = Math.floor(s.rand() * s.leylines.length);
    s.pulses.push({ line, k: 0, speed: 0.34 + s.rand() * 0.14 });
    s.nextPulse = 1.6 + s.rand() * 1.8;
  }
  for (let i = s.pulses.length - 1; i >= 0; i--) {
    const p = s.pulses[i]!;
    p.k += dt * p.speed;
    if (p.k >= 1) {
      const ley = s.leylines[p.line];
      if (ley) s.rings.push({ age: 0, life: 4.8, color: ley.color });
      s.pulses.splice(i, 1);
    }
  }

  for (let i = s.rings.length - 1; i >= 0; i--) {
    const ring = s.rings[i]!;
    ring.age += dt;
    if (ring.age >= ring.life) s.rings.splice(i, 1);
  }

  // Rising spellfire embers and mana motes.
  s.emberClock += dt;
  while (s.emberClock >= 0.09) {
    s.emberClock -= 0.09;
    spawnEmber(s, false);
  }
  for (let i = s.embers.length - 1; i >= 0; i--) {
    const e = s.embers[i]!;
    e.life += dt;
    if (e.life >= e.total || e.y < -30) {
      s.embers.splice(i, 1);
      continue;
    }
    e.x += (e.vx + Math.sin(s.t * 1.4 + e.phase) * e.sway) * dt;
    e.y += e.vy * dt;
  }
}

/** Paints the static basalt vault, candlelit mana pools and carved leyline grooves once per resize/palette. */
export function paintVault(ctx: CanvasRenderingContext2D, s: SanctumSceneState, colors: SanctumColors): void {
  const { w, h } = s;
  const cx = s.center.x * w;
  const cy = s.center.y * h;
  const rad = astrolabeRadius(s);
  const deep = mixHex(colors.stone, '#000000', 0.58);
  const warmStone = mixHex(colors.stone, colors.gilt, 0.08);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, deep);
  bg.addColorStop(0.42, colors.stone);
  bg.addColorStop(0.82, warmStone);
  bg.addColorStop(1, deep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Hearth glow behind the astrolabe.
  const hearth = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, Math.max(w, h) * 0.62);
  hearth.addColorStop(0, rgba(colors.ember, 0.18));
  hearth.addColorStop(0.34, rgba(colors.gilt, 0.12));
  hearth.addColorStop(0.68, rgba(colors.aether, 0.05));
  hearth.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hearth;
  ctx.fillRect(0, 0, w, h);

  // Subtle five-color mana aura pools out in the sanctum alcoves.
  MANA_GEMS.forEach((gem, i) => {
    const a = -Math.PI / 2 + (i * TAU) / 5;
    const gx = cx + Math.cos(a) * rad * 2.05;
    const gy = cy + Math.sin(a) * rad * 1.75;
    const pool = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad * 1.35);
    pool.addColorStop(0, rgba(gem.glow, 0.075));
    pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, w, h);
  });

  // Carved geometric sanctum arches in the background stone.
  ctx.save();
  ctx.strokeStyle = rgba(colors.gilt, 0.08);
  ctx.lineWidth = 1.2;
  for (const k of [1.52, 2.08, 2.68]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad * k, 0, TAU);
    ctx.stroke();
  }

  // Carved leyline channels leading into the astrolabe.
  s.leylines.forEach((ley) => {
    if (ley.pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(ley.pts[0]!.x, ley.pts[0]!.y);
    for (let i = 1; i < ley.pts.length; i++) ctx.lineTo(ley.pts[i]!.x, ley.pts[i]!.y);
    ctx.strokeStyle = rgba(colors.gilt, 0.13);
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = rgba(ley.color, 0.16);
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  ctx.restore();
}

function drawAstrolabe(ctx: CanvasRenderingContext2D, s: SanctumSceneState, colors: SanctumColors, cx: number, cy: number): void {
  const rad = astrolabeRadius(s);
  const giltBright = mixHex(colors.gilt, '#ffffff', 0.42);

  // Outer brass degree ring with faceted cardinal compass points.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.outerTurn);

  ctx.strokeStyle = rgba(colors.gilt, 0.42);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, rad * 1.18, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = rgba(colors.gilt, 0.24);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, rad * 1.11, 0, TAU);
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60;
    const major = i % 6 === 0;
    const r0 = rad * (major ? 1.09 : 1.13);
    const r1 = rad * (major ? 1.21 : 1.18);
    ctx.strokeStyle = major ? rgba(giltBright, 0.62) : rgba(colors.gilt, 0.26);
    ctx.lineWidth = major ? 1.6 : 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // Ten geometric diamond studs around the outer rim.
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(rad * 1.18, 0);
    ctx.fillStyle = i % 2 === 0 ? rgba(giltBright, 0.8) : rgba(colors.ember, 0.68);
    ctx.beginPath();
    ctx.moveTo(0, -4.2);
    ctx.lineTo(5.5, 0);
    ctx.lineTo(0, 4.2);
    ctx.lineTo(-5.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Middle counter-rotating decagram filigree lattice.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.midTurn);
  const midR = rad * 0.92;
  ctx.strokeStyle = rgba(colors.gilt, 0.28);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a1 = (i * TAU) / 10;
    const a2 = (((i + 3) % 10) * TAU) / 10;
    ctx.moveTo(Math.cos(a1) * midR, Math.sin(a1) * midR);
    ctx.lineTo(Math.cos(a2) * midR, Math.sin(a2) * midR);
  }
  ctx.stroke();

  ctx.strokeStyle = rgba(colors.aether, 0.22);
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Inner spellfire seal framing the Home emblem.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.innerTurn);
  const inR = rad * 0.66;
  ctx.strokeStyle = rgba(colors.ember, 0.36);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, inR, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    ctx.fillStyle = rgba(giltBright, 0.65);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * inR, Math.sin(a) * inR, 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawGemAndTrail(
  ctx: CanvasRenderingContext2D,
  gem: GemOrbit,
  px: number,
  py: number,
  t: number,
): void {
  const spec = MANA_GEMS[gem.index]!;
  // Ribbon trail.
  if (gem.trail.length > 1) {
    for (let i = 0; i < gem.trail.length - 1; i++) {
      const a = gem.trail[i]!;
      const b = gem.trail[i + 1]!;
      const fade = 1 - i / gem.trail.length;
      ctx.strokeStyle = rgba(spec.glow, fade * 0.42);
      ctx.lineWidth = 4.6 * fade + 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x + px, a.y + py);
      ctx.lineTo(b.x + px, b.y + py);
      ctx.stroke();
    }
  }

  const head = gem.trail[0];
  if (!head) return;
  const x = head.x + px;
  const y = head.y + py;
  const breathe = 0.88 + 0.12 * Math.sin(t * 2.4 + gem.index * 1.26);

  // Soft volumetric mana halo.
  const halo = ctx.createRadialGradient(x, y, 0, x, y, 26 * breathe);
  halo.addColorStop(0, rgba(spec.core, 0.72));
  halo.addColorStop(0.35, rgba(spec.glow, 0.38));
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 26 * breathe, 0, TAU);
  ctx.fill();

  // Faceted cut diamond crystal with gold bezel.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(gem.angle + Math.PI / 2);
  const r = 7.4;
  ctx.fillStyle = spec.glow;
  ctx.strokeStyle = '#fff6dc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25);
  ctx.lineTo(r * 0.9, 0);
  ctx.lineTo(0, r * 1.25);
  ctx.lineTo(-r * 0.9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = spec.core;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.72);
  ctx.lineTo(r * 0.48, 0);
  ctx.lineTo(0, r * 0.72);
  ctx.lineTo(-r * 0.48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSanctum(
  ctx: CanvasRenderingContext2D,
  s: SanctumSceneState,
  colors: SanctumColors,
  vaultLayer: HTMLCanvasElement | null = null,
): void {
  const { w, h } = s;
  ctx.clearRect(0, 0, w, h);
  if (vaultLayer) ctx.drawImage(vaultLayer, 0, 0, w, h);
  else paintVault(ctx, s, colors);

  const px = s.view.x * 14;
  const py = s.view.y * 10;
  const cx = s.center.x * w + px * 0.65;
  const cy = s.center.y * h + py * 0.65;
  const rad = astrolabeRadius(s);
  const giltBright = mixHex(colors.gilt, '#ffffff', 0.48);

  // Far twinkling dust motes.
  s.dust.forEach((d) => {
    const alpha = 0.16 + 0.34 * (0.5 + 0.5 * Math.sin(s.t * d.speed + d.phase));
    ctx.fillStyle = rgba(d.warm ? giltBright : colors.aether, alpha);
    ctx.beginPath();
    ctx.arc(d.x + px * 0.25, d.y + py * 0.25, d.size, 0, TAU);
    ctx.fill();
  });

  // Expanding spell-rings from converged leyline pulses.
  s.rings.forEach((ring) => {
    const u = ring.age / ring.life;
    const rr = rad * (0.68 + u * 1.65);
    const alpha = Math.sin(Math.min(1, u) * Math.PI) * 0.34;
    ctx.save();
    ctx.strokeStyle = rgba(ring.color, alpha);
    ctx.lineWidth = 2.2 * (1 - u * 0.6);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, TAU);
    ctx.stroke();
    ctx.restore();
  });

  // Travelling leyline surges.
  s.pulses.forEach((pulse) => {
    const ley = s.leylines[pulse.line];
    if (!ley || ley.pts.length < 2) return;
    const idx = pulse.k * (ley.pts.length - 1);
    const i0 = Math.min(ley.pts.length - 2, Math.floor(idx));
    const frac = idx - i0;
    const p0 = ley.pts[i0]!;
    const p1 = ley.pts[i0 + 1]!;
    const x = p0.x + (p1.x - p0.x) * frac + px * 0.45;
    const y = p0.y + (p1.y - p0.y) * frac + py * 0.45;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 24);
    glow.addColorStop(0, rgba('#ffffff', 0.85));
    glow.addColorStop(0.35, rgba(ley.color, 0.55));
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, TAU);
    ctx.fill();
  });

  // Concentric brass and spellfire astrolabe rings.
  drawAstrolabe(ctx, s, colors, cx, cy);

  // Orbiting five-color mana crystals.
  s.gems.forEach((gem) => drawGemAndTrail(ctx, gem, px * 0.65, py * 0.65, s.t));

  // Pointer lantern warmth when moving across the chamber.
  const lx = (s.view.x * 0.5 + 0.5) * w;
  const ly = (s.view.y * 0.5 + 0.5) * h;
  const lantern = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.min(w, h) * 0.28);
  lantern.addColorStop(0, rgba(colors.gilt, 0.075));
  lantern.addColorStop(0.5, rgba(colors.ember, 0.03));
  lantern.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lantern;
  ctx.fillRect(0, 0, w, h);

  // Rising spellfire embers and drifting mana sparks.
  s.embers.forEach((e) => {
    const u = e.life / e.total;
    const env = u < 0.18 ? u / 0.18 : u > 0.72 ? (1 - u) / 0.28 : 1;
    const hex = e.color === 'gilt' ? giltBright : e.color === 'ember' ? colors.ember : e.color;
    const ex = e.x + px * (0.35 + e.z * 0.85);
    const ey = e.y + py * (0.35 + e.z * 0.85);
    const halo = ctx.createRadialGradient(ex, ey, 0, ex, ey, e.size * 3.8);
    halo.addColorStop(0, rgba('#fff9e8', env * 0.85));
    halo.addColorStop(0.38, rgba(hex, env * 0.55));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ex, ey, e.size * 3.8, 0, TAU);
    ctx.fill();
  });
}
