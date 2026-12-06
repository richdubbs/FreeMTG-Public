/**
 * Log lines every player reads: a life change names the spell or ability that caused it (CR 119.3), a token that leaves the battlefield ceases to exist
 * without saying "token" twice (CR 704.5d), and a payment refused for lack of mana names the payer instead of "you" (CR 118.3, 118.12).
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { castAuto, find, pass, passBoth, scenario } from '../m3/scenario';

const tgt = (id: string): DecisionAnswer => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id }] });
const texts = (s: GameState): string[] => s.log.map((e) => e.text);

describe('log lines name what happened in plain words', () => {
  it('CR 119.3: Swords to Plowshares: the life gain names the spell, not "an effect"', () => {
    let s = scenario(['Swords to Plowshares', 'Plains', 'Grizzly Bears'], { p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = castAuto(s, 'Swords to Plowshares', { answers: [tgt(find(s, 'Grizzly Bears', 'battlefield', 'p2'))] });
    s = passBoth(s);
    const gain = texts(s).find((t) => / gains 2 life/.test(t));
    expect(gain).toMatch(/gains 2 life \(Swords to Plowshares\)\. Life: 22\./);
    expect(texts(s).some((t) => t.includes('(an effect)'))).toBe(false);
  });

  it('CR 704.5d: a token that dies ceases to exist, said once ("Soldier Token ceases to exist ...")', () => {
    let s = scenario(['Raise the Alarm', 'Shock', 'Plains', 'Mountain'], { p1: { hand: ['Raise the Alarm'], battlefield: ['Plains', 'Plains'] }, p2: { hand: ['Shock'], battlefield: ['Mountain'] } });
    s = castAuto(s, 'Raise the Alarm');
    s = passBoth(s);
    const soldier = find(s, 'Soldier Token', 'battlefield', 'p1');
    s = castAuto(pass(s), 'Shock', { player: 'p2', answers: [tgt(soldier)] });
    s = passBoth(s);
    const line = texts(s).find((t) => /ceases to exist/.test(t));
    expect(line).toBe("Soldier Token ceases to exist (a token can't stay outside the battlefield).");
  });

  it('CR 118.12: Mana Leak against a player with no mana left: the line names the payer, never "you"', () => {
    let s = scenario(['Grizzly Bears', 'Mana Leak', 'Forest', 'Island'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] }, p2: { hand: ['Mana Leak'], battlefield: ['Island', 'Island'] } });
    s = castAuto(s, 'Grizzly Bears'); s = pass(s);
    s = castAuto(s, 'Mana Leak', { player: 'p2', answers: [tgt(find(s, 'Grizzly Bears', 'stack'))] });
    s = passBoth(s);
    const line = texts(s).find((t) => /can't pay \{3\}/.test(t));
    expect(line).toBe("Alice can't pay {3} with the mana they can produce.");
  });
});
