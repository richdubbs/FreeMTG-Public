/**
 * Tests for the five Magic color plane 3D backgrounds (White, Blue, Black, Red, Green; no colorless), deterministic geometry & simulation output,
 * persistent store, and the Home screen's plane switcher UI.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../src/app/nav';
import { ProfilesStore, resetProfilesStoreForTests, templateProfileId } from '../src/profiles/profiles';
import { HomePlanePicker } from '../src/screens/HomePlanePicker';
import { HomeScreen } from '../src/screens/HomeScreen';
import { createPlaneSim, emitCreatures, emitParticles, FLOATS_PER_PARTICLE_VERT, stepPlaneSim } from '../src/screens/planes/creatures';
import { FLOATS_PER_VERT, MeshBuilder } from '../src/screens/planes/mesh';
import {
  HOME_PLANE_STORAGE_KEY,
  HomePlaneStore,
  MANA_PLANE_IDS,
  PLANE_INFO,
  resetHomePlaneStoreForTests,
} from '../src/screens/planes/types';
import { buildStaticWorld, emitDynamicWorldObjects } from '../src/screens/planes/worlds';
import {
  buildConvergenceMotes,
  CONVERGENCE_FS,
  CONVERGENCE_PARTICLE_COUNT,
  CONVERGENCE_VS,
  evaluateSanctumCycle,
  focusTargetFor,
  MOTE_FS,
  MOTE_VS,
  SANCTUM_CYCLE_DURATION,
} from '../src/screens/planes/convergenceRenderer';
import { memoryStorage } from './game-fixtures';

afterEach(() => {
  resetProfilesStoreForTests();
  resetHomePlaneStoreForTests();
  vi.restoreAllMocks();
});

function checkMeshValid(data: Float32Array, vertexCount: number, label: string): void {
  expect(vertexCount, `${label} vertexCount`).toBeGreaterThan(200);
  expect(data.length).toBe(vertexCount * FLOATS_PER_VERT);
  for (let i = 0; i < vertexCount; i++) {
    const o = i * FLOATS_PER_VERT;
    const x = data[o]!;
    const y = data[o + 1]!;
    const z = data[o + 2]!;
    const nx = data[o + 3]!;
    const ny = data[o + 4]!;
    const nz = data[o + 5]!;
    const r = data[o + 6]!;
    const g = data[o + 7]!;
    const b = data[o + 8]!;
    expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${label} finite pos`).toBe(true);
    expect(Math.hypot(nx, ny, nz), `${label} unit normal`).toBeCloseTo(1, 3);
    expect(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1, `${label} valid rgb`).toBe(true);
  }
}

describe('five Magic color planes (no colorless)', () => {
  it('defines strictly W, U, B, R, G with distinct titles and zero colorless plane', () => {
    expect(MANA_PLANE_IDS).toEqual(['W', 'U', 'B', 'R', 'G']);
    expect(Object.keys(PLANE_INFO)).toEqual(['W', 'U', 'B', 'R', 'G']);
    expect('C' in PLANE_INFO).toBe(false);
    const titles = new Set(MANA_PLANE_IDS.map((id) => PLANE_INFO[id].title));
    expect(titles.size).toBe(5);
  });

  it.each(MANA_PLANE_IDS)('builds deterministic 3D world monuments, animated objects, articulated creatures, and particles for %s', (plane) => {
    const staticA = buildStaticWorld(plane, 2026);
    const staticB = buildStaticWorld(plane, 2026);
    expect(staticA.vertexCount).toBe(staticB.vertexCount);
    expect(staticA.slice()).toEqual(staticB.slice());
    checkMeshValid(staticA.slice(), staticA.vertexCount, `${plane} static`);

    const runDyn = () => {
      const sim = createPlaneSim(plane, 2026);
      for (let i = 0; i < 60 * 3; i++) stepPlaneSim(sim, 1 / 60);
      const dyn = new MeshBuilder(4096);
      emitDynamicWorldObjects(dyn, plane, sim.t);
      emitCreatures(dyn, sim);
      const part = new Float32Array(220 * 6 * FLOATS_PER_PARTICLE_VERT);
      const pVerts = emitParticles(part, sim, [1, 0, 0], [0, 1, 0]);
      return { dyn, pVerts, part };
    };

    const a = runDyn();
    const b = runDyn();
    expect(a.dyn.vertexCount).toBe(b.dyn.vertexCount);
    expect(a.dyn.slice()).toEqual(b.dyn.slice());
    expect(a.pVerts).toBeGreaterThanOrEqual(140 * 6);
    checkMeshValid(a.dyn.slice(), a.dyn.vertexCount, `${plane} dynamic+creatures`);
  });

  it.each(MANA_PLANE_IDS)('keeps creature passages and idle poses finite with unit normals across a 45s span for %s', (plane) => {
    const sim = createPlaneSim(plane, 2026);
    const dyn = new MeshBuilder(4096);
    for (let t = 0; t <= 45; t += 1.5) {
      sim.t = t;
      dyn.reset();
      emitDynamicWorldObjects(dyn, plane, sim.t);
      emitCreatures(dyn, sim);
      checkMeshValid(dyn.slice(), dyn.vertexCount, `${plane} t=${t}`);
    }
  });
});

describe('Five-color Mana Convergence GPU shaders', () => {
  it('defines deterministic GPU motes covering all five colors evenly and keeps all five colors strongly weighted', () => {
    const a = buildConvergenceMotes();
    const b = buildConvergenceMotes();
    expect(a).toEqual(b);
    expect(a.length).toBe(CONVERGENCE_PARTICLE_COUNT * 5);

    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < CONVERGENCE_PARTICLE_COUNT; i++) {
      const idx = a[i * 5 + 1]!;
      expect(idx >= 0 && idx <= 4).toBe(true);
      counts[idx]!++;
    }
    expect(counts).toEqual([48, 48, 48, 48, 48]);

    for (const id of MANA_PLANE_IDS) {
      const focused = focusTargetFor(id, false);
      const cycling = focusTargetFor(id, true);
      expect(Math.min(...focused)).toBeGreaterThanOrEqual(0.8);
      expect(Math.max(...focused)).toBeGreaterThan(1.3);
      expect(Math.min(...cycling)).toBeGreaterThanOrEqual(0.9);
    }

    // Shaders stay GLSL ES 1.00 compatible and represent all five elemental anchors & planes of magic
    expect(CONVERGENCE_VS).toContain('attribute vec2 aPos');
    expect(CONVERGENCE_FS).toContain('POS_W');
    expect(CONVERGENCE_FS).toContain('POS_U');
    expect(CONVERGENCE_FS).toContain('POS_B');
    expect(CONVERGENCE_FS).toContain('POS_R');
    expect(CONVERGENCE_FS).toContain('POS_G');
    expect(CONVERGENCE_FS).toContain('renderPlaneWhite');
    expect(CONVERGENCE_FS).toContain('renderPlaneBlue');
    expect(CONVERGENCE_FS).toContain('renderPlaneBlack');
    expect(CONVERGENCE_FS).toContain('renderPlaneRed');
    expect(CONVERGENCE_FS).toContain('renderPlaneGreen');
    expect(CONVERGENCE_FS).toContain('uSidePortal0');
    expect(MOTE_VS).toContain('gl_PointSize');
    expect(MOTE_FS).toContain('gl_PointCoord');
  });

  it('shifts smoothly from calmest dormant state through awakening, surging, open portals, and subsiding back to calm', () => {
    // Calm baseline at t=0 and initial still frame t=4.2: zero latent energy and zero open portals
    for (const t of [0, 4.2, SANCTUM_CYCLE_DURATION]) {
      const calm = evaluateSanctumCycle(t);
      expect(calm.state).toBe('calm');
      expect(calm.energy).toBe(0);
      expect(calm.surge).toBe(0);
      expect(calm.portal).toBe(0);
      for (const s of calm.sides) {
        expect(s.energy).toBe(0);
        expect(s.portal).toBe(0);
      }
    }

    // Awakening: latent conduits & runes power up progressively with organic per-side stagger
    const wake = evaluateSanctumCycle(13.5);
    expect(wake.state).toBe('awakening');
    expect(wake.energy).toBeGreaterThan(0.1);
    expect(wake.reach).toBeGreaterThan(0.15);
    expect(wake.portal).toBe(0);
    expect(wake.sides[0].energy).toBeGreaterThan(wake.sides[4].energy);

    // Surging: sides react and pulsate strongly before portals tear open
    const surge = evaluateSanctumCycle(24.5);
    expect(surge.state).toBe('surging');
    expect(surge.energy).toBeGreaterThan(0.7);
    expect(surge.surge).toBeGreaterThan(0.5);
    expect(surge.portal).toBe(0);

    // Planar Portal Open: all five portals open wide behind the pillars
    const open = evaluateSanctumCycle(36.5);
    expect(open.state).toBe('portal');
    expect(open.portal).toBeCloseTo(1, 5);
    for (const s of open.sides) {
      expect(s.portal).toBeCloseTo(1, 5);
      expect(s.energy).toBeCloseTo(1, 5);
    }

    // Subsiding: portals closed, energy receding back into calm
    const subside = evaluateSanctumCycle(48.0);
    expect(subside.state).toBe('subsiding');
    expect(subside.portal).toBe(0);
    expect(subside.energy).toBeGreaterThan(0);
    expect(subside.energy).toBeLessThan(0.5);
  });
});

describe('HomePlaneStore', () => {
  it('defaults to Sunlit Plains with cycling on, persists selections, and cycles W -> U -> B -> R -> G -> W', () => {
    const storage = memoryStorage();
    const store = new HomePlaneStore(storage);
    expect(store.get()).toEqual({ plane: 'W', cycle: true, overrideTemplate: false });

    store.advancePlane();
    expect(store.get().plane).toBe('U');
    expect(store.get().cycle).toBe(true);

    store.selectPlane('R');
    expect(store.get()).toEqual({ plane: 'R', cycle: false, overrideTemplate: true });

    const reloaded = new HomePlaneStore(storage);
    expect(reloaded.get()).toEqual({ plane: 'R', cycle: false, overrideTemplate: true });

    reloaded.setCycle(true);
    expect(reloaded.get().cycle).toBe(true);
    reloaded.resetToTheme();
    expect(reloaded.get()).toEqual({ plane: 'R', cycle: false, overrideTemplate: false });
    expect(JSON.parse(storage.getItem(HOME_PLANE_STORAGE_KEY)!)).toEqual({ plane: 'R', cycle: false, overrideTemplate: false });
  });
});

describe('HomePlanePicker and HomeScreen sanctum canvas', () => {
  function setup() {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const profiles = new ProfilesStore(memoryStorage());
    const planes = new HomePlaneStore(memoryStorage());
    resetProfilesStoreForTests(profiles);
    resetHomePlaneStoreForTests(planes);
    return {
      profiles,
      planes,
      ...render(
        <NavProvider>
          <HomeScreen />
          <HomePlanePicker activeTemplate="sanctum" store={planes} />
        </NavProvider>,
      ),
    };
  }

  it('switches among all five color planes, toggles Cycle, uses zero img tags, and hides sanctum canvas when scene is off', () => {
    const { profiles, planes, container } = setup();
    const aside = screen.getByRole('complementary', { name: 'Mana plane' });
    const buttons = within(within(aside).getByRole('group', { name: 'Color planes' })).getAllByRole('button');
    expect(buttons).toHaveLength(5);
    expect(aside.querySelectorAll('img')).toHaveLength(0);
    expect(buttons[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(aside.querySelector('.hpl-meta')).toBeNull();
    expect(container.querySelector('canvas.home-plane-scene.sanctum-scene')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Blue: Sapphire Isles' }));
    expect(planes.get().plane).toBe('U');
    expect(planes.get().cycle).toBe(false);
    expect(buttons[1]!.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Black: Eclipsed Mire' }));
    expect(planes.get().plane).toBe('B');
    expect(buttons[2]!.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Red: Volcanic Peaks' }));
    expect(planes.get().plane).toBe('R');
    expect(buttons[3]!.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Green: Ancient Canopy' }));
    expect(planes.get().plane).toBe('G');
    expect(buttons[4]!.getAttribute('aria-pressed')).toBe('true');

    const cycleBtn = within(aside).getByRole('button', { name: 'Cycle' });
    expect(cycleBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(cycleBtn);
    expect(planes.get().cycle).toBe(true);
    expect(cycleBtn.getAttribute('aria-pressed')).toBe('true');

    // Switching template to Neon Grid and resetting override removes the plane canvas; disabling scene hides it as well.
    act(() => profiles.select(templateProfileId('neonGrid')));
    act(() => planes.resetToTheme());
    expect(container.querySelector('canvas.home-plane-scene')).toBeNull();

    act(() => {
      const id = profiles.create('No scene', { ...profiles.active().look, template: 'sanctum', scene: false })!;
      profiles.select(id);
    });
    expect(container.querySelector('canvas.home-plane-scene')).toBeNull();
  });
});
