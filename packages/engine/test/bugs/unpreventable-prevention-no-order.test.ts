/**
 * CR 615.12, 616.1: damage that can't be prevented (Stomp: "Damage can't be prevented this turn.") is not prevented by Fog, and a prevention effect with no
 * other part changes nothing, so the order in which it and a replacement effect (Furnace of Rath) apply can't change the result: the defending player is not
 * asked to choose an order that offers "Fog: prevent the damage".
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { answer, declareAttackers, declareBlockers, find, lifeOf, passUntil, scenario, toDeclareAttackers } from '../m4/helpers';
import { castAuto, pass } from '../m3/scenario';

/** Alice casts Stomp at Bob, attacks with Grizzly Bears, Bob casts Fog; returns the questions asked until the end of combat and Bob's life. */
function stompThenFog(withFurnace: boolean): { asked: string[]; life: number; log: string[] } {
  let s: GameState = scenario(['Grizzly Bears', 'Bonecrusher Giant // Stomp', 'Mountain', 'Fog', 'Forest', 'Furnace of Rath'], {
    p1: { battlefield: ['Grizzly Bears', 'Mountain', 'Mountain', ...(withFurnace ? ['Furnace of Rath'] : [])], hand: ['Bonecrusher Giant // Stomp'] },
    p2: { battlefield: ['Forest'], hand: ['Fog'] },
  });
  s = castAuto(s, 'Bonecrusher Giant // Stomp', { face: 1 });
  for (let i = 0; i < 6 && s.pending?.kind !== 'priority'; i++) {
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
  }
  while (s.zones.stack.length) s = pass(s);
  const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
  s = declareAttackers(toDeclareAttackers(s), [[bears]]);
  s = passUntil(s, (x) => x.pending?.player === 'p2' && x.pending?.kind === 'priority', "Bob's priority");
  s = castAuto(s, 'Fog', { player: 'p2' });
  while (s.zones.stack.length) s = pass(s);
  const asked: string[] = [];
  for (let i = 0; i < 30 && s.turn.step !== 'endCombat'; i++) {
    if (s.pending?.kind === 'declareBlockers') { s = declareBlockers(s, []); continue; }
    if (s.pending?.kind === 'chooseReplacement') {
      asked.push(s.pending.options.map((o) => o.label).join(' | '));
      const fog = s.pending.options.find((o) => /Fog/.test(o.label)) ?? s.pending.options[0]!;
      s = answer(s, { kind: 'chooseReplacement', id: fog.id });
      continue;
    }
    s = pass(s);
  }
  return { asked, life: lifeOf(s, 'p2'), log: s.log.map((l) => l.text) };
}

describe("damage that can't be prevented and a prevention effect", () => {
  it('Stomp, then Fog: the Bears still deal their 2 damage, and the log says why', () => {
    const r = stompThenFog(false);
    expect(r.life).toBe(16);
    expect(r.asked).toEqual([]);
    expect(r.log).toContain("Fog can't prevent the damage to Bob: it can't be prevented.");
  });

  it('Stomp and Furnace of Rath, then Fog: no question about the order of Fog and Furnace, and the damage is doubled', () => {
    const r = stompThenFog(true);
    expect(r.asked).toEqual([]);
    expect(r.life).toBe(12);
  });
});
