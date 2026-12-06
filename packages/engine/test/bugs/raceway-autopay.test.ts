import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, advanceTo, answer, find, scenario } from '../m3/scenario';
import { tweak } from '../m4/helpers';

// Automatic payment with a land that has a one-mana and a two-mana ability (Muraganda Raceway at max speed: "{T}: Add {C}." and
// "Max speed — {T}: Add {C}{C}."): the one-mana ability is not used for a generic mana a basic land can pay, so the land stays ready to make two.
function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
// the Oracle wordings
const DEFS = [
  card('Muraganda Raceway', '', 'Land', 'Start your engines! (If you have no speed, it starts at 1. It increases once on each of your turns when an opponent loses life. Max speed is 4.)\n{T}: Add {C}.\nMax speed — {T}: Add {C}{C}.'),
  card('Prowcatcher Specialist', '{1}{R}', 'Creature — Goblin Warrior', 'Haste\nExhaust — {3}{R}: Put two +1/+1 counters on this creature. (Activate each exhaust ability only once.)', ['2', '1']),
  card('Walking Sarcophagus', '{2}', 'Artifact Creature — Zombie Cat', 'Start your engines! (If you have no speed, it starts at 1. It increases once on each of your turns when an opponent loses life. Max speed is 4.)\nMax speed — This creature gets +1/+2.', ['2', '1']),
];
const auto = { kind: 'payCost' as const, auto: true as const };
const tapped = (s: GameState, name: string): boolean[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name).map((id) => s.objects[id]!.tapped);
function payAll(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 8 && t.pending && t.pending.kind === 'payCost'; i++) t = answer(t, auto);
  return t;
}
const maxSpeed = (s: GameState): GameState => tweak(s, (t) => { t.designations.speed = { ...(t.designations.speed ?? {}), p1: 4 }; });

describe('auto pay keeps a land that can make two mana', () => {
  it('Prowcatcher Specialist ({1}{R}) is paid with basic lands, not the Raceway', () => {
    let s = scenario(['Mountain', 'Plains'], { defs: DEFS, p1: { hand: ['Prowcatcher Specialist'], battlefield: ['Muraganda Raceway', 'Mountain', 'Mountain', 'Plains'] } });
    s = maxSpeed(advanceTo(s, 3, 'main1'));
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Prowcatcher Specialist', 'hand') }));
    expect(s.zones.stack.length).toBe(1);
    expect(tapped(s, 'Muraganda Raceway')).toEqual([false]);
    expect([...tapped(s, 'Mountain'), ...tapped(s, 'Plains')].filter(Boolean).length).toBe(2);
  });
  it('the Raceway still pays {2} with its two-mana ability', () => {
    let s = scenario(['Mountain', 'Plains'], { defs: DEFS, p1: { hand: ['Walking Sarcophagus'], battlefield: ['Muraganda Raceway', 'Mountain', 'Plains'] } });
    s = maxSpeed(advanceTo(s, 3, 'main1'));
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Walking Sarcophagus', 'hand') }));
    expect(s.zones.stack.length).toBe(1);
    expect(tapped(s, 'Muraganda Raceway')).toEqual([true]);
    expect(tapped(s, 'Mountain')).toEqual([false]);
    expect(tapped(s, 'Plains')).toEqual([false]);
  });
  it('below max speed the Raceway pays a generic mana as before (its only ability makes one)', () => {
    let s = scenario(['Mountain', 'Plains'], { defs: DEFS, p1: { hand: ['Prowcatcher Specialist'], battlefield: ['Muraganda Raceway', 'Mountain', 'Plains'] } });
    s = advanceTo(s, 3, 'main1');
    s = payAll(act(s, { type: 'cast', player: 'p1', card: find(s, 'Prowcatcher Specialist', 'hand') }));
    expect(s.zones.stack.length).toBe(1);
    expect(tapped(s, 'Muraganda Raceway')).toEqual([true]);
    expect(tapped(s, 'Plains')).toEqual([false]);
  });
});
