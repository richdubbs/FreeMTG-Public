/**
 * What a populate or amass choice is for. Populate: "choose a creature token you control and create a token that's a copy of it" (CR 701.36a); amass: "choose an
 * Army creature you control; put N +1/+1 counters on it" (CR 701.47a). With two tokens to choose from, the question says what happens to the one chosen.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const SOLDIERS = card('Test Soldiers', 'Sorcery', 'Create two 1/1 white Soldier creature tokens.');
const ARMY = card('Test Army', 'Sorcery', 'Create a 1/1 black Zombie Army creature token.');
const ROOTBORN = card('Rootborn Defenses', 'Instant', 'Populate. Creatures you control gain indestructible until end of turn.');
const DISMISSAL = card('Callous Dismissal', 'Sorcery', 'Return target nonland permanent to its owner\'s hand.\nAmass Zombies 1.');
const BEAR = compileCard({ name: 'Test Bear', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bear', oracle_text: '', colors: [], keywords: [], power: '2', toughness: '2' } as OracleCard);
const DEFS = [SOLDIERS, ARMY, ROOTBORN, DISMISSAL, BEAR];

function cast(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind !== 'priority') {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield', 'p2') }] });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
const promptOf = (s: GameState): string => (s.pending as { prompt?: string } | undefined)?.prompt ?? '';

describe('populate and amass say what the chosen token is for', () => {
  it('CR 701.36a: Rootborn Defenses with two Soldier tokens: "choose 1 to create a token that\'s a copy of"', () => {
    let s = scenario([], { p1: { hand: ['Test Soldiers', 'Rootborn Defenses'] }, defs: DEFS });
    s = passBoth(cast(s, 'Test Soldiers'));
    s = passBoth(cast(s, 'Rootborn Defenses'));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(promptOf(s)).toBe('Rootborn Defenses: choose 1 to create a token that\'s a copy of');
  });
  it('CR 701.47a: Callous Dismissal with two Armies: "choose 1 to put a +1/+1 counter on"', () => {
    let s = scenario([], { p1: { hand: ['Test Army', 'Test Army', 'Callous Dismissal'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    s = passBoth(cast(s, 'Test Army'));
    s = passBoth(cast(s, 'Test Army'));
    s = passBoth(cast(s, 'Callous Dismissal'));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(promptOf(s)).toBe('Callous Dismissal: choose 1 to put a +1/+1 counter on');
  });
  it('CR 701.47a: the log names the amass with its creature type and number ("Callous Dismissal: amass Zombies 1.")', () => {
    let s = scenario([], { p2: { battlefield: ['Test Bear'] }, p1: { hand: ['Callous Dismissal'] }, defs: DEFS });
    s = passBoth(cast(s, 'Callous Dismissal'));
    const lines = s.log.map((e) => e.text);
    expect(lines).toContain('Callous Dismissal: amass Zombies 1.');
    expect(lines).not.toContain('Callous Dismissal: amass.');
  });
});
