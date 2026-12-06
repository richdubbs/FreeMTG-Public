/**
 * Putting simultaneous triggered abilities on the stack (CR 603.3b, 603.3d, 101.4): the order question names each ability by its source and text and says
 * which resolves first; it carries each source; the opponent is shown only that the other player is deciding; each target question names the ability it
 * is for; and the non-active player's abilities end on top of the active player's (APNAP).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Beast', oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const PONY = card('Two Trick Pony', 'Whenever Two Trick Pony attacks, it deals 1 damage to any target.\nWhenever Two Trick Pony attacks, tap target creature an opponent controls.', ['2', '2']);
const WATCHER = card('Watcher', 'Whenever a creature attacks you, you gain 1 life.', ['1', '1']);
const SPOTTER = card('Spotter', 'Whenever a creature attacks you, Spotter deals 1 damage to target creature.', ['1', '3']);

function attack(): GameState {
  let s: GameState = scenario([], { p1: { battlefield: ['Two Trick Pony'] }, p2: { battlefield: ['Watcher', 'Spotter'] }, defs: [PONY, WATCHER, SPOTTER] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  return answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Two Trick Pony', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
}
type Order = { kind: 'order'; prompt: string; items: { id: string; label: string; sourceId?: string }[] };

describe('ordering simultaneous triggers and choosing their targets', () => {
  it('CR 603.3b: the active player orders first; rows name source and text and carry the source; the opponent sees only a wait', () => {
    const s = attack();
    const d = s.pending as unknown as Order;
    expect(d.kind).toBe('order');
    expect(d.prompt).toMatch(/last one on top of it and resolves first/);
    expect(d.items.map((i) => i.label)).toEqual([
      'Two Trick Pony: Whenever Two Trick Pony attacks, it deals 1 damage to any target.',
      'Two Trick Pony: Whenever Two Trick Pony attacks, tap target creature an opponent controls.',
    ]);
    expect(d.items.every((i) => i.sourceId === find(s, 'Two Trick Pony', 'battlefield', 'p1'))).toBe(true);
    expect(viewFor(s, 'p2').pending?.kind).toBe('priority');
  });

  it('CR 603.3d, 101.4: each target question names its ability; the non-active player\'s abilities go on top', () => {
    let s = attack();
    const d = s.pending as unknown as Order;
    s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) } as DecisionAnswer);
    expect(s.pending?.prompt).toBe('Choose 1 target: any target (for Two Trick Pony\'s ability).');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    expect(s.pending?.prompt).toBe('Choose 1 target: target creature an opponent controls (for Two Trick Pony\'s ability).');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Watcher', 'battlefield', 'p2') }] } as DecisionAnswer);
    const d2 = s.pending as unknown as Order;
    expect([d2.kind, (d2 as { player?: string }).player]).toEqual(['order', 'p2']);
    s = answer(s, { kind: 'order', ids: d2.items.map((i) => i.id) } as DecisionAnswer);
    expect(s.pending?.prompt).toBe('Choose 1 target: target creature (for Spotter\'s ability).');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Two Trick Pony', 'battlefield', 'p1') }] } as DecisionAnswer);
    expect(s.zones.stack.map((id) => s.objects[id]!.stack?.sourceName)).toEqual(['Two Trick Pony', 'Two Trick Pony', 'Watcher', 'Spotter']);
  });
});
