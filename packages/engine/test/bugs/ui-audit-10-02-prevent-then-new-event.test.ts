/**
 * CR 615.5: the additional effect of a prevention effect ("If damage is prevented this way, ~ deals that much damage to that source's controller") takes place
 * immediately after the prevented event: its damage is a new event, so a replacement effect already applied to the prevented damage (Furnace of Rath) applies
 * to it again (CR 614.5 limits an effect to one application to an event and the events that replace it, not to a new event).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, castAuto, find, pass, scenario } from '../m3/scenario';

const life = (s: GameState, id: string): number => s.players.find((p) => p.id === id)!.life;

function palmAgainstBolt(first: 'Furnace of Rath' | 'Deflecting Palm'): GameState {
  let s = scenario(['Deflecting Palm', 'Furnace of Rath', 'Lightning Bolt', 'Mountain', 'Plains'], {
    p1: { hand: ['Deflecting Palm'], battlefield: ['Mountain', 'Plains'] },
    p2: { hand: ['Lightning Bolt'], battlefield: ['Furnace of Rath', 'Mountain'] },
  });
  s = pass(s); // p1 passes in its main phase: p2 gets priority
  s = castAuto(s, 'Lightning Bolt', { player: 'p2' });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  s = pass(s); // p2 passes: p1 responds
  s = castAuto(s, 'Deflecting Palm');
  for (let i = 0; i < 40 && s.zones.stack.length > 0; i++) {
    const d = s.pending!;
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Lightning Bolt', 'stack')] } as never);
    else if (d.kind === 'chooseReplacement') {
      const opt = d.options.find((o) => o.label.startsWith(first))!;
      s = answer(s, { kind: 'chooseReplacement', id: opt.id });
    } else s = pass(s);
  }
  return s;
}

describe("Deflecting Palm's damage back is a new event that Furnace of Rath doubles (CR 615.5, 614.5)", () => {
  it('Furnace first: 6 prevented, Palm deals 6, doubled to 12', () => {
    const s = palmAgainstBolt('Furnace of Rath');
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(8);
  }, 60000);
  it('Palm first: 3 prevented, Palm deals 3, doubled to 6', () => {
    const s = palmAgainstBolt('Deflecting Palm');
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(14);
  }, 60000);
});
