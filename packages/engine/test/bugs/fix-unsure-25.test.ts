/** CR 201.4, 201.4d, 709.4a: "choose a card name" (Pithing Needle) takes the name of one face, not the combined name of a two-faced card. */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '../../src/index';
import { act, answer, find, pass, reject, scenario } from '../m3/scenario';

function toNameChoice(): GameState {
  let s = scenario(['Pithing Needle', 'Plains'], { p1: { hand: ['Pithing Needle'], battlefield: ['Plains'] } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Pithing Needle', 'hand') });
  for (let i = 0; i < 10 && s.pending?.kind !== 'chooseName'; i++) s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
  expect(s.pending?.kind).toBe('chooseName');
  return s;
}

describe('choose a card name: one face', () => {
  it('refuses the combined name of a double-faced card', () => {
    const s = toNameChoice();
    const d = s.pending!;
    const err = reject(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseName', name: 'Kytheon, Hero of Akros // Gideon, Battle-Forged' } });
    expect(err.message).toMatch(/one face/);
    expect(err.rules).toContain('CR 201.4');
  });
  it('accepts either face name', () => {
    for (const name of ['Kytheon, Hero of Akros', 'Gideon, Battle-Forged']) {
      const s = answer(toNameChoice(), { kind: 'chooseName', name });
      const needle = find(s, 'Pithing Needle', 'battlefield');
      expect(JSON.stringify(s.objects[needle])).toContain(name);
    }
  });
});

describe('priority prompt in another player\'s step', () => {
  it('CR 117.1: names whose step it is when the player is not the active player', () => {
    let s = scenario(['Lightning Bolt'], { p2: { hand: ['Lightning Bolt'] } });
    expect(s.turn.activePlayer).toBe('p1');
    for (let i = 0; i < 4 && s.pending?.player !== 'p2'; i++) s = pass(s);
    const active = s.players.find((p) => p.id === 'p1')!.name;
    expect(s.pending?.player).toBe('p2');
    expect(s.pending!.prompt).toContain(`${active}'s `);
    s = pass(s);
    for (let i = 0; i < 4 && s.pending?.player !== 'p1'; i++) s = pass(s);
    expect(s.pending!.prompt).not.toContain(`${active}'s `);
  });
});

describe('who decides, as other viewers see it', () => {
  it('CR 725.1, 509.1: a player who is not involved sees who makes the decision, not what it is', () => {
    const s0 = scenario(['Plains'], { p1: { battlefield: ['Plains'] } });
    const s = { ...s0, pending: { ...s0.pending!, kind: 'chooseName', what: 'cardName', player: 'p1', decidedBy: 'p2', prompt: 'Choose a card name (secret)' } } as GameState;
    const seen = viewFor(s, null).pending!;
    expect(seen).toMatchObject({ kind: 'priority', player: 'p1', decidedBy: 'p2' });
    expect(seen.prompt).not.toContain('secret');
  });
});
