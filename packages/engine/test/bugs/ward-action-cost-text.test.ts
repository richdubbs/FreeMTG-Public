/**
 * CR 702.21a, 118.3: a ward cost that is an action of its own ("Ward—Discard a card", "Ward—Sacrifice a creature") reads as that action in the trigger's
 * text and the prompt, not as "pays Discard a card". Real card wordings: Shock, Sunset Saboteur, Evin, Waterdeep Opportunist, Waterfall Aerialist.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const SHOCK = card('Shock', 'Instant', 'Shock deals 2 damage to any target.', { cost: '{0}' });
const SABOTEUR = card('Sunset Saboteur', 'Creature — Human Rogue', 'Menace\nWard—Discard a card.\nWhenever this creature attacks, put a +1/+1 counter on target creature an opponent controls.', { pt: ['4', '1'], cost: '{1}{B}' });
const EVIN = card('Evin, Waterdeep Opportunist', 'Legendary Creature — Human Rogue', 'Menace\nWard—Sacrifice a creature.\nEvin gets +2/+0 for each Treasure you control.\nWhenever one or more players sacrifice one or more creatures, you create a tapped Treasure token. This ability triggers only once each turn.', { pt: ['2', '4'], cost: '{3}{B}' });
const AERIALIST = card('Waterfall Aerialist', 'Creature — Djinn Wizard', 'Flying\nWard {2}', { pt: ['3', '1'], cost: '{3}{U}' });
const LIFE_WARD = card('Life Ward', 'Creature — Spirit', 'Ward—Pay 3 life.', { pt: ['2', '2'], cost: '{2}' });
const DEFS = [SHOCK, SABOTEUR, EVIN, AERIALIST, LIFE_WARD];

/** Alice casts Shock (her only card) at Bob's creature and passes until the ward trigger is done; the log. */
function shockAt(name: string): string[] {
  let s: GameState = scenario([], { defs: DEFS, p1: { hand: ['Shock'] }, p2: { battlefield: [name] } });
  const id = find(s, name, 'battlefield', 'p2');
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 6 && s.pending?.kind === 'priority'; i++) s = pass(s);
  if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false } as never);
  return s.log.map((l) => l.text);
}
const trigger = (log: string[]): string => log.find((t) => / triggers: Whenever/.test(t)) ?? '';

describe('a ward cost that is an action reads as that action', () => {
  it('Sunset Saboteur: "unless that player discards a card"; no card to discard, Shock is countered', () => {
    const log = shockAt('Sunset Saboteur');
    expect(trigger(log)).toMatch(/counter that spell or ability unless that player discards a card\.$/);
    expect(log).toContain('Shock is countered.');
  });
  it('Evin: "unless that player sacrifices a creature"', () => {
    expect(trigger(shockAt('Evin, Waterdeep Opportunist'))).toMatch(/unless that player sacrifices a creature\.$/);
  });
  it('mana and life ward costs read as before', () => {
    expect(trigger(shockAt('Waterfall Aerialist'))).toMatch(/unless that player pays \{2\}\.$/);
    expect(trigger(shockAt('Life Ward'))).toMatch(/unless that player pays 3 life\.$/);
  });
});
