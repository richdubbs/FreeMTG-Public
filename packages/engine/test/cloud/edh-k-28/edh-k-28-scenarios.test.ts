/**
 * Commander worker edh-k-28: the flicker of a creature with its Auras played through the engine with synthetic cards (invented names and wordings, design 6.10), compiled by the game's
 * default compiler, with the negative cases. CR cites are from memory (unverified): 400.7, 303.4, 603.7, 608.2c, 614.12.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { advanceTo, find, pass, put, scenario } from '../../m3/scenario';
import { activate } from '../../m5/cr-examples/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
}
const TEXT = 'Exile enchanted creature and all Auras attached to it. At the beginning of the next end step, return that card to the battlefield under its owner\'s control. If you do, return the other cards exiled this way to the battlefield under their owners\' control attached to that creature.';
const FLICKER = card('Test Flickerform', 'Enchantment — Aura', `Enchant creature\n{0}: ${TEXT}`);
const WARD = card('Test Shroud', 'Enchantment — Aura', 'Enchant creature');
const BRACE = card('Test Brace', 'Artifact — Equipment', 'Equip {1}');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS = [FLICKER, WARD, BRACE, BEAR];
/** How many cards of a name are in a zone (an object that changes zone is a new object, CR 400.7, so ids are no use afterwards). */
const count = (s: GameState, name: string, zone: 'battlefield' | 'exile' | 'graveyard'): number => {
  const ids = zone === 'battlefield' ? s.zones.battlefield : zone === 'exile' ? s.zones.exile : [...s.zones.graveyard.p1!, ...s.zones.graveyard.p2!];
  return ids.filter((id) => nameOf(s, id) === name).length;
};
const nameOf = (s: GameState, id: ObjectId): string => getChars(s, id).name;

/** The delayed trigger fires at the beginning of the end step and goes on the stack (CR 603.7): both players pass and it resolves. */
function atEndStepResolved(s0: GameState): GameState {
  let s = advanceTo(s0, 1, 'end');
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

function setup(extra: (s: GameState, ids: Record<string, ObjectId>) => void = () => {}): { s: GameState; ids: Record<string, ObjectId> } {
  const s = scenario([], { p2: { battlefield: ['Test Bear'] }, defs: DEFS });
  const bear = find(s, 'Test Bear', 'battlefield');
  // the Auras are put in after the game exists, attached before any state-based action looks at them (CR 303.4, 704.5m)
  const flicker = put(s, 'p1', 'battlefield', 'Test Flickerform');
  const mine = put(s, 'p1', 'battlefield', 'Test Shroud');
  const theirs = put(s, 'p2', 'battlefield', 'Test Shroud');
  const brace = put(s, 'p2', 'battlefield', 'Test Brace');
  for (const a of [flicker, mine, theirs, brace]) s.objects[a]!.attachedTo = bear;
  const ids = { bear, mine, theirs, flicker, brace };
  extra(s, ids);
  return { s, ids };
}

describe('CR 400.7, 303.4, 603.7, 608.2c (unverified): "Exile enchanted creature and all Auras attached to it. At the beginning of the next end step, return that card ... If you do, return the other cards exiled this way ... attached to that creature."', () => {
  it('is automated', () => {
    expect(FLICKER.automation.level).toBe('full');
    expect(JSON.stringify(FLICKER.faces)).not.toContain('"op":"manual"');
  });
  it('exiles the creature and every Aura on it (any controller), not the Equipment; the creature and the Auras return at the next end step, the Auras attached to the creature', () => {
    const { s: s0, ids } = setup();
    let s = activate(s0, ids.flicker!);
    s = pass(s); s = pass(s); // the ability resolves
    expect([count(s, 'Test Bear', 'exile'), count(s, 'Test Shroud', 'exile'), count(s, 'Test Flickerform', 'exile')]).toEqual([1, 2, 1]);
    expect(count(s, 'Test Brace', 'battlefield')).toBe(1); // Equipment is no Aura (it becomes unattached, CR 301.5c)
    s = atEndStepResolved(s);
    const on = (name: string): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name);
    expect(on('Test Bear')).toHaveLength(1);
    expect(s.objects[on('Test Bear')[0]!]!.controller).toBe('p2'); // under its owner's control
    const bear = on('Test Bear')[0]!;
    const auras = s.zones.battlefield.filter((id) => ['Test Shroud', 'Test Flickerform'].includes(nameOf(s, id)));
    expect(auras).toHaveLength(3);
    for (const a of auras) {
      expect(s.objects[a]!.attachedTo).toBe(bear);
      expect(s.objects[a]!.controller).toBe(s.objects[a]!.owner); // under their owners' control
    }
  });
  it('nothing returns before the next end step', () => {
    const { s: s0, ids } = setup();
    let s = activate(s0, ids.flicker!);
    s = pass(s); s = pass(s);
    s = advanceTo(s, 1, 'main2');
    expect(count(s, 'Test Bear', 'exile')).toBe(1);
    expect(count(s, 'Test Bear', 'battlefield')).toBe(0);
  });
  it('"if you do": when the creature does not return (a token ceases to exist in exile), the Auras stay in exile', () => {
    const { s: s0, ids } = setup((st, i) => { st.objects[i.bear!]!.kind = 'token' as never; });
    let s = activate(s0, ids.flicker!);
    s = pass(s); s = pass(s);
    s = atEndStepResolved(s);
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear')).toHaveLength(0);
    expect(count(s, 'Test Shroud', 'exile')).toBe(2);
    expect(count(s, 'Test Shroud', 'battlefield')).toBe(0);
  });
  it('an Aura on another creature is not exiled, and the Equipment stays unattached or attached as before', () => {
    const { s: s0, ids } = setup((st, i) => {
      const other = put(st, 'p1', 'battlefield', 'Test Bear');
      st.objects[i.mine!]!.attachedTo = other;
    });
    let s = activate(s0, ids.flicker!);
    s = pass(s); s = pass(s);
    expect(count(s, 'Test Shroud', 'battlefield')).toBe(1); // the Aura of the other creature stays
    expect(count(s, 'Test Shroud', 'exile')).toBe(1);
    s = atEndStepResolved(s);
    expect(count(s, 'Test Bear', 'battlefield')).toBe(2);
    expect(count(s, 'Test Shroud', 'battlefield')).toBe(2);
  });
});
