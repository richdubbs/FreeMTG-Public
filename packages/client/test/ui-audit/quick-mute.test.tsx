/** The game Menu has a quick mute (Settings, Sound effects) that says its state in words, and Settings has a "your move" switch. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { LocalConnection } from '../../src/connection/LocalConnection';
import { GameBar } from '../../src/game/GameBar';
import { SoundSection } from '../../src/settings/SoundSection';
import { DEFAULT_SOUND, sanitizeSettings, SettingsStore } from '../../src/settings/settings';
import { useSettings } from '../../src/settings/useSettings';
import { smallConfig } from '../helpers';

const memory = (): Storage => {
  const m = new Map<string, string>();
  return { length: 0, key: () => null, clear: () => m.clear(), getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

function Bar({ store }: { store: SettingsStore }) {
  const conn = useState(() => {
    const c = new LocalConnection(smallConfig('quick-mute', { options: { skipMulligans: true, startingPlayer: 'p1' } }));
    c.acceptHandoff();
    return c;
  })[0];
  const on = useSettings(store).sound.enabled;
  return (
    <GameBar
      view={conn.view()}
      undo={{ available: false, can: false, run: () => {} }}
      concedable={['p1']}
      onConcede={() => {}}
      onLeave={() => {}}
      onSettings={() => {}}
      onAbout={() => {}}
      sound={{ on, set: (v) => store.update((cur) => ({ sound: { ...cur.sound, enabled: v } })) }}
    />
  );
}

describe('quick mute in the game Menu', () => {
  it('says the sound is on, mutes on a press (the saved Sound effects setting), says so, and turns it back on', () => {
    const store = new SettingsStore(memory());
    render(<Bar store={store} />);
    fireEvent.click(screen.getByRole('button', { name: /Menu$/ }));
    const menu = screen.getByRole('group', { name: 'Game menu' });
    const mute = within(menu).getByRole('button', { name: /^Mute sound/ });
    expect(mute.getAttribute('aria-pressed')).toBe('false');
    expect(mute.textContent).toContain('Sound is on');
    expect(mute.getAttribute('title')).toBeNull();

    fireEvent.click(mute);
    expect(store.get().sound.enabled).toBe(false);
    // The menu stays open, so the player sees what the press did.
    const muted = within(screen.getByRole('group', { name: 'Game menu' })).getByRole('button', { name: /^Mute sound/ });
    expect(muted.getAttribute('aria-pressed')).toBe('true');
    expect(muted.textContent).toContain('Muted: nothing plays');

    fireEvent.click(muted);
    expect(store.get().sound.enabled).toBe(true);
    expect(store.get().sound).toEqual({ ...DEFAULT_SOUND });
  });

  it('is not in the menu when the screen gives no sound control', () => {
    const conn = new LocalConnection(smallConfig('quick-mute-2', { options: { skipMulligans: true, startingPlayer: 'p1' } }));
    conn.acceptHandoff();
    render(<GameBar view={conn.view()} undo={{ available: false, can: false, run: () => {} }} concedable={[]} onConcede={() => {}} onLeave={() => {}} onSettings={() => {}} onAbout={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Menu$/ }));
    expect(within(screen.getByRole('group', { name: 'Game menu' })).queryByRole('button', { name: /Mute/ })).toBeNull();
  });
});

describe('"Your move" sound switch in Settings', () => {
  it('on by default, saved when turned off, explained on screen; an old record without it reads as on', () => {
    const store = new SettingsStore(memory());
    function S() {
      return <SoundSection sound={useSettings(store).sound} store={store} />;
    }
    render(<S />);
    const box = screen.getByRole('checkbox', { name: '"Your move" sound' }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(screen.getByText(/The short chime when the game waits for a decision of yours/)).toBeTruthy();
    fireEvent.click(box);
    expect(store.get().sound.yourMove).toBe(false);
    expect(store.get().sound.enabled).toBe(true);
    expect(sanitizeSettings({ sound: { enabled: true } }).sound.yourMove).toBe(true);
    expect(sanitizeSettings({ sound: { yourMove: false } }).sound.yourMove).toBe(false);
  });
});
