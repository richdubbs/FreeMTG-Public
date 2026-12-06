/**
 * CR 603.3b, 702.121a: melee triggers of several attackers ("it gets +1/+1 until end of turn for each opponent you attacked this combat") only pump their own source
 * by a count fixed once attackers are declared, so their order changes nothing: no order question, whether the attackers went at one player or at several. Each
 * attacker still gets the full bonus.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, mpScenario } from '../m12/rules/helpers';
import { charsOfObject } from '../../src/index';

function attack(spread: boolean): { s: GameState; asked: string[] } {
  let s: GameState = mpScenario({ players: 4, cards: ['Adriana, Captain of the Guard', 'Grizzly Bears'], zones: { p1: { battlefield: ['Adriana, Captain of the Guard', 'Grizzly Bears', 'Grizzly Bears'] } } });
  const asked: string[] = [];
  for (let i = 0; i < 300 && s.turn.step !== 'declareBlockers' && s.turn.step !== 'combatDamage'; i++) {
    const d = s.pending!;
    if (d.kind === 'declareAttackers') {
      const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
      s = answer(s, { kind: 'declareAttackers', attacks: mine.map((id, k) => ({ attacker: id, defender: spread ? (['p2', 'p3', 'p4'] as const)[k]! : 'p2' })) });
    } else if (d.kind === 'priority') {
      if (s.turn.step === 'declareAttackers' && s.zones.stack.length === 0 && asked.length + 1 > 0 && s.log.some((l) => /attacks with/.test(l.text))) break;
      s = act(s, { type: 'pass', player: d.player });
    } else { asked.push(d.kind); if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((x) => x.id) }); else throw new Error(`unexpected ${d.kind}`); }
  }
  return { s, asked };
}
const powers = (s: GameState): number[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').map((id) => Number(charsOfObject(s, s.objects[id]!).power)).sort((x, y) => x - y);

describe('melee from several attackers (Adriana gives it to the others)', () => {
  it('attacking three different players: no order question, each gets +3/+3', () => {
    const { s, asked } = attack(true);
    expect(asked).toEqual([]);
    expect(powers(s)).toEqual([5, 5, 7]);
  });
  it('all at one player: no order question, each gets +1/+1', () => {
    const { s, asked } = attack(false);
    expect(asked).toEqual([]);
    expect(powers(s)).toEqual([3, 3, 5]);
  });
});
