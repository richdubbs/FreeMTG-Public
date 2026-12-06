/**
 * CR 702.21a, 101.2: ward counters the spell unless its cost is paid, but a spell that can't be countered resolves either way, so the target prompt does
 * not warn "pay {2} or Abrupt Decay is countered". Real wordings: Abrupt Decay, Murder, Hexbane Tortoise.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, ChooseTargetsDecision, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const DECAY = card('Abrupt Decay', 'Instant', "This spell can't be countered.\nDestroy target nonland permanent with mana value 3 or less.", { cost: '{0}' });
const MURDER = card('Murder', 'Instant', 'Destroy target creature.', { cost: '{0}' });
const TORTOISE = card('Hexbane Tortoise', 'Creature — Turtle', 'Ward {2} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)', { pt: ['3', '2'], cost: '{2}{G}', keywords: ['Ward'] });
const DEFS = [DECAY, MURDER, TORTOISE];

const targetsOf = (spell: string): ChooseTargetsDecision => {
  let s: GameState = scenario([], { p1: { hand: [spell] }, p2: { battlefield: ['Hexbane Tortoise'] }, defs: DEFS });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  return s.pending as ChooseTargetsDecision;
};

describe('the ward note in the target prompt', () => {
  it('Murder at Hexbane Tortoise: "ward: pay {2} or Murder is countered"', () => {
    const d = targetsOf('Murder');
    expect(d.kind).toBe('chooseTargets');
    expect(d.targetCosts?.[0]?.why).toMatch(/^ward: pay \{2\} or Murder is countered$/);
  });
  it('Abrupt Decay (can\'t be countered) at Hexbane Tortoise: no ward note', () => {
    const d = targetsOf('Abrupt Decay');
    expect(d.kind).toBe('chooseTargets');
    expect(d.targetCosts).toBeUndefined();
  });
});
