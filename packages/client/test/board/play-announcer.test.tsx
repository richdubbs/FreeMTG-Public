/**
 * The spoken-only line (game/PlayAnnouncer.tsx) that reads the other players' spells with their targets and the viewer's life changes to a screen reader,
 * while the prompt only says "respond to Shock or pass" or "Waiting for ..." (CR 601.2, 119.3).
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { PlayAnnouncer, playAnnouncement } from '../../src/game/PlayAnnouncer';
import { castAuto, find, pass, scenario } from '../../../engine/test/m3/scenario';

afterEach(() => {
  document.body.innerHTML = '';
});

function start(): GameState {
  return scenario(['Shock', 'Mountain', 'Grizzly Bears'], { p1: { hand: ['Shock', 'Shock', 'Shock'], battlefield: ['Mountain', 'Mountain', 'Mountain'] }, p2: { battlefield: ['Grizzly Bears'] } });
}
type Target = { kind: 'object'; id: string } | { kind: 'player'; id: string };
function shock(s: GameState, target: Target): GameState {
  s = castAuto(s, 'Shock', { answers: [{ kind: 'chooseTargets', targets: [target] }] } as Parameters<typeof castAuto>[2]);
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
const lastSeq = (s: GameState) => s.log[s.log.length - 1]!.seq;

describe("the other players' plays and my life changes are read out (CR 601.2, 119.3)", () => {
  it('names the spell, its caster and its target, and the life lost, only to the other player', () => {
    const s0 = start();
    const s1 = shock(s0, { kind: 'player', id: 'p2' });
    const heard = playAnnouncement(viewFor(s1, 'p2'), lastSeq(s0));
    expect(heard).toMatch(/Alice casts Shock targeting Bob/);
    expect(heard).toMatch(/Bob loses 2 life/);
    expect(playAnnouncement(viewFor(s1, 'p1'), lastSeq(s0))).not.toMatch(/casts/);
    expect(playAnnouncement(viewFor(s1, null), lastSeq(s0))).toBe('');
  });

  it('a live region that is there, empty, from the start and speaks only the new lines', () => {
    const s0 = start();
    const { rerender } = render(<PlayAnnouncer view={viewFor(s0, 'p2')} />);
    const region = screen.getByTestId('play-announcer');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('');
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p2');
    const s1 = shock(s0, { kind: 'object', id: bears });
    rerender(<PlayAnnouncer view={viewFor(s1, 'p2')} />);
    expect(region.textContent).toMatch(/^Alice casts Shock targeting Grizzly Bears/);
    const s2 = shock(s1, { kind: 'player', id: 'p2' });
    rerender(<PlayAnnouncer view={viewFor(s2, 'p2')} />);
    expect(region.textContent).toMatch(/^Alice casts Shock targeting Bob/);
    expect(region.textContent).not.toMatch(/Grizzly Bears/);
    const line = region.firstElementChild;
    const s3 = shock(s2, { kind: 'player', id: 'p2' });
    rerender(<PlayAnnouncer view={viewFor(s3, 'p2')} />);
    expect(region.textContent).toMatch(/^Alice casts Shock targeting Bob/);
    expect(region.firstElementChild).not.toBe(line);
  });

  it('says nothing for the game so far, nor when the seat on screen changes', () => {
    const s1 = shock(start(), { kind: 'player', id: 'p2' });
    const { rerender } = render(<PlayAnnouncer view={viewFor(s1, 'p2')} />);
    const region = screen.getByTestId('play-announcer');
    expect(region.textContent).toBe('');
    const s2 = shock(s1, { kind: 'player', id: 'p2' });
    rerender(<PlayAnnouncer view={viewFor(s2, 'p1')} />);
    expect(region.textContent).toBe('');
  });
});
