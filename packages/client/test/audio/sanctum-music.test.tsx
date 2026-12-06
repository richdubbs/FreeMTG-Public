/**
 * Tests for the procedural Arcane Sanctum Web Audio soundtrack ("Sanctum of the Five Planes"):
 * verifies musical composition validity (chords, arpeggios, melody), algorithmic cathedral reverb impulse generation,
 * ref-counted hold/release, dynamic intensity transitions (Calm -> Awakening -> Surging -> Portal Open), persistence,
 * and the Home screen's Sanctum music toggle.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavProvider } from '../../src/app/nav';
import {
  buildCathedralImpulse,
  midiHz,
  resetSanctumMusicForTests,
  SANCTUM_CHORDS,
  SANCTUM_MELODY,
  SANCTUM_MUSIC_STORAGE_KEY,
  SANCTUM_STEP_S,
  SANCTUM_TOTAL_STEPS,
  SanctumMusicPlayer,
} from '../../src/audio/sanctumMusic';
import { ProfilesStore, resetProfilesStoreForTests, templateProfileId } from '../../src/profiles/profiles';
import { HomeScreen } from '../../src/screens/HomeScreen';
import { DEFAULT_SOUND, SettingsStore } from '../../src/settings/settings';
import { SoundSection } from '../../src/settings/SoundSection';
import { memoryStorage } from '../game-fixtures';

function fakeParam(initial = 0) {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

function fakeAudioContext() {
  const oscs: { type: string; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended?: () => void }[] = [];
  const connect = vi.fn(function (this: unknown, target: unknown) {
    return target;
  });
  const disconnect = vi.fn();
  const makeNode = () => ({ connect, disconnect });

  const ctx = {
    state: 'running' as AudioContextState,
    sampleRate: 48000,
    currentTime: 10,
    createGain: vi.fn(() => ({ ...makeNode(), gain: fakeParam(1) })),
    createBiquadFilter: vi.fn(() => ({ ...makeNode(), type: 'lowpass', frequency: fakeParam(1000), Q: fakeParam(1) })),
    createStereoPanner: vi.fn(() => ({ ...makeNode(), pan: fakeParam(0) })),
    createDelay: vi.fn(() => ({ ...makeNode(), delayTime: fakeParam(0) })),
    createChannelMerger: vi.fn(() => makeNode()),
    createConvolver: vi.fn(() => ({ ...makeNode(), buffer: null as AudioBuffer | null })),
    createBuffer: vi.fn((channels: number, length: number, sr: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate: sr,
        getChannelData: (ch: number) => data[ch]!,
      } as unknown as AudioBuffer;
    }),
    createOscillator: vi.fn(() => {
      const osc = {
        ...makeNode(),
        type: 'sine',
        frequency: fakeParam(440),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscs.push(osc);
      return osc;
    }),
  };
  return { ctx: ctx as unknown as AudioContext, destination: makeNode() as unknown as AudioNode, oscs };
}

afterEach(() => {
  resetSanctumMusicForTests();
  resetProfilesStoreForTests();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Arcane Sanctum musical score & cathedral reverb', () => {
  it('defines a valid 16-bar D Dorian / D minor progression, arpeggios, and non-overlapping melody', () => {
    expect(SANCTUM_CHORDS).toHaveLength(8);
    expect(SANCTUM_TOTAL_STEPS).toBe(128);
    for (const c of SANCTUM_CHORDS) {
      expect(c.bass).toHaveLength(2);
      expect(c.pad.length).toBeGreaterThanOrEqual(4);
      expect(c.arp).toHaveLength(8);
      expect(c.bells.length).toBeGreaterThanOrEqual(4);
      for (const midi of [...c.bass, ...c.pad, ...c.arp, ...c.bells]) {
        const hz = midiHz(midi);
        expect(Number.isFinite(hz) && hz > 30 && hz < 5000).toBe(true);
      }
    }
    let lastEnd = -1;
    for (const note of SANCTUM_MELODY) {
      expect(note.step).toBeGreaterThanOrEqual(0);
      expect(note.step + note.steps).toBeLessThanOrEqual(SANCTUM_TOTAL_STEPS);
      expect(note.step).toBeGreaterThanOrEqual(lastEnd);
      expect(note.vel).toBeGreaterThan(0);
      expect(note.vel).toBeLessThanOrEqual(1);
      lastEnd = note.step + note.steps;
    }
  });

  it('builds a finite, decaying stereo cathedral reverb impulse response', () => {
    const { ctx } = fakeAudioContext();
    const ir = buildCathedralImpulse(ctx, 1.0);
    expect(ir.numberOfChannels).toBe(2);
    expect(ir.length).toBe(48000);
    const l = ir.getChannelData(0);
    const r = ir.getChannelData(1);
    let headPeak = 0;
    let tailPeak = 0;
    for (let i = 0; i < l.length; i++) {
      expect(Number.isFinite(l[i]) && Number.isFinite(r[i])).toBe(true);
      if (i < 8000) headPeak = Math.max(headPeak, Math.abs(l[i]!));
      if (i > 42000) tailPeak = Math.max(tailPeak, Math.abs(l[i]!));
    }
    expect(headPeak).toBeGreaterThan(0.05);
    expect(tailPeak).toBeLessThan(headPeak * 0.5);
  });
});

describe('SanctumMusicPlayer lifecycle & dynamic state response', () => {
  it('auto-starts immediately on hold when audio can unlock without a click (desktop app launch)', () => {
    vi.useFakeTimers();
    const fake = fakeAudioContext();
    let unlocked = false;
    let onUnlockCb: (() => void) | null = null;
    const unlockSpy = vi.fn(() => {
      unlocked = true;
      onUnlockCb?.();
    });

    const player = new SanctumMusicPlayer({
      getBus: () => (unlocked ? { ctx: fake.ctx, destination: fake.destination } : null),
      unlock: unlockSpy,
      onUnlock: (fn) => {
        onUnlockCb = fn;
        return () => {
          onUnlockCb = null;
        };
      },
      storage: memoryStorage(),
    });

    const release = player.hold();
    expect(unlockSpy).toHaveBeenCalledTimes(1);
    expect(player.getSnapshot()).toEqual({ enabled: true, playing: true, awaitingGesture: false });
    expect(fake.oscs.length).toBeGreaterThan(0);

    release();
    expect(player.getSnapshot().playing).toBe(false);
    player.dispose();
  });

  it('waits for audio unlock when autoplay is blocked, schedules richer voices as intensity rises from Calm to Portal Open, and persists mute', () => {
    vi.useFakeTimers();
    const storage = memoryStorage();
    const fake = fakeAudioContext();
    let unlocked = false;
    let onUnlockCb: (() => void) | null = null;

    const player = new SanctumMusicPlayer({
      getBus: () => (unlocked ? { ctx: fake.ctx, destination: fake.destination } : null),
      unlock: () => {
        // Simulates a browser blocking autoplay until a user gesture occurs
      },
      onUnlock: (fn) => {
        onUnlockCb = fn;
        return () => {
          onUnlockCb = null;
        };
      },
      storage,
    });

    const release = player.hold();
    expect(player.getSnapshot()).toEqual({ enabled: true, playing: false, awaitingGesture: true });

    // User clicks anywhere -> unlock fires -> music starts scheduling immediately
    unlocked = true;
    onUnlockCb?.();
    expect(player.getSnapshot()).toEqual({ enabled: true, playing: true, awaitingGesture: false });

    // Step through a full 2-bar chord (16 steps) in Calm state
    for (let i = 0; i < 15; i++) {
      (fake.ctx as unknown as { currentTime: number }).currentTime += SANCTUM_STEP_S;
      player.scheduleWindow();
    }
    const calmOscs = fake.oscs.length;
    expect(calmOscs).toBeGreaterThan(10);

    // Advance through the next 2-bar chord (16 steps) in Portal Open intensity
    // -> schedules fuller choir extensions, octave harp, extra mana bells, lead melody, and ritual drums
    player.setIntensity(1, 1, 1);
    for (let i = 0; i < 16; i++) {
      (fake.ctx as unknown as { currentTime: number }).currentTime += SANCTUM_STEP_S;
      player.scheduleWindow();
    }
    const portalOscs = fake.oscs.length - calmOscs;
    expect(portalOscs).toBeGreaterThan(calmOscs);

    // Muting stops playback and persists to localStorage
    player.setEnabled(false);
    expect(player.getSnapshot()).toEqual({ enabled: false, playing: false, awaitingGesture: false });
    expect(storage.getItem(SANCTUM_MUSIC_STORAGE_KEY)).toBe('off');

    // Re-enabling starts again cleanly
    player.setEnabled(true);
    expect(player.getSnapshot().playing).toBe(true);
    expect(storage.getItem(SANCTUM_MUSIC_STORAGE_KEY)).toBe('on');

    release();
    expect(player.getSnapshot().playing).toBe(false);
    player.dispose();
  });
});

describe('Music checkbox on Home and Settings', () => {
  it('shows the Music checkbox on Home for Arcane Sanctum, stays synced with Settings -> Sound, and hides on other templates', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const profiles = new ProfilesStore(memoryStorage());
    resetProfilesStoreForTests(profiles);
    const player = new SanctumMusicPlayer({
      getBus: () => null,
      unlock: () => {},
      onUnlock: () => () => {},
      storage: memoryStorage(),
    });
    resetSanctumMusicForTests(player);

    const { rerender } = render(
      <NavProvider>
        <HomeScreen />
      </NavProvider>,
    );

    const homeBox = screen.getByRole('checkbox', { name: /Music/i }) as HTMLInputElement;
    expect(homeBox.checked).toBe(true);
    fireEvent.click(homeBox);
    expect(homeBox.checked).toBe(false);
    fireEvent.click(homeBox);
    expect(homeBox.checked).toBe(true);

    // Settings -> Sound also has a synced Music checkbox
    const settingsStore = new SettingsStore(memoryStorage());
    rerender(<SoundSection sound={DEFAULT_SOUND} store={settingsStore} />);
    const settingsBox = screen.getByRole('checkbox', { name: 'Music' }) as HTMLInputElement;
    expect(settingsBox.checked).toBe(true);
    fireEvent.click(settingsBox);
    expect(settingsBox.checked).toBe(false);
    expect(player.getSnapshot().enabled).toBe(false);

    profiles.select(templateProfileId('neonGrid'));
    rerender(
      <NavProvider>
        <HomeScreen />
      </NavProvider>,
    );
    expect(screen.queryByRole('checkbox', { name: /Music/i })).toBeNull();
  });
});
