/**
 * Commander group F, round edh-f-23: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with its negative cases, and the parser change.
 *
 *   CR 107.3c, 602.2b, 122.1   "Pay {1} for each +1/+1 counter on this creature: Regenerate this creature." (Skeleton Scavengers): the cost is {X}, X the number of those counters on
 *                              the source as the ability is activated (never announced).
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId } from '../../../src/index';
import { defaultParseOptions, parseCard } from '../../../src/parser/parse';
import { TEMPLATE_SET } from '../../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../../src/model/capabilities';
import { act, life, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';
import { card as synthetic, fullyAutomated } from '../../m5/templates/support';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;
const tappedLands = (s: GameState): number => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Plains' && s.objects[id]!.tapped).length;

describe('CR 107.3c, 602.2b, 122.1: "Pay {1} for each +1/+1 counter on ~: ..." (Skeleton Scavengers)', () => {
  const BONES = card('Test Hungry Bones', 'Creature — Skeleton', 'Pay {1} for each +1/+1 counter on Test Hungry Bones: You gain 1 life.', ['0', '0']);
  const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  it('is full', () => expect(full(BONES), JSON.stringify(BONES.automation)).toBe(true));
  const board = (n: number, lands: number): GameState => scenario([], { defs: [BONES, PLAINS], p1: { battlefield: [{ name: 'Test Hungry Bones', counters: { '+1/+1': n } }, ...Array(lands).fill('Plains')] } });
  const activate = (s: GameState): GameState => { const src = on(s, 'Test Hungry Bones'); return resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never))); };
  it('with two counters the cost is {2}: two lands are tapped, nothing is asked for X', () => {
    const s = activate(board(2, 3));
    expect(tappedLands(s)).toBe(2);
    expect(life(s, 'p1')).toBe(21);
  });
  it('with three counters the cost is {3}', () => {
    const s = activate(board(3, 3));
    expect(tappedLands(s)).toBe(3);
    expect(life(s, 'p1')).toBe(21);
  });
  it('negative: with three counters and two lands the cost can not be paid', () => {
    const s = board(3, 2);
    expect(() => activate(s)).toThrow();
    expect(life(s, 'p1')).toBe(20);
  });
  it('review (CR 107.3; Unbound Flourishing, Rosheen Meanderer): the cost has no {X}: an "ability with {X} in its activation cost" trigger does not see it, and mana for "costs that contain {X}" can not pay it', () => {
    const GIANT = card('Test X Giant', 'Creature — Giant', '{T}: Add {C}{C}{C}{C}. Spend this mana only on costs that contain {X}.', ['4', '4']);
    // the real Unbound Flourishing (a fixture card): "Whenever you ... activate an ability, if ... that ability's activation cost contains {X}, copy that spell or ability."
    let s = scenario(['Unbound Flourishing'], { defs: [BONES, PLAINS], p1: { battlefield: [{ name: 'Test Hungry Bones', counters: { '+1/+1': 1 } }, 'Plains', 'Unbound Flourishing'] } });
    s = activate(s);
    expect(life(s, 'p1')).toBe(21); // one life: the ability was not copied
    expect(full(GIANT), JSON.stringify(GIANT.automation)).toBe(true);
    if (full(GIANT)) {
      const g = scenario([], { defs: [BONES, PLAINS, GIANT], p1: { battlefield: [{ name: 'Test Hungry Bones', counters: { '+1/+1': 2 } }, 'Test X Giant'] } });
      expect(() => activate(g)).toThrow();
    }
  });
  it('the cost follows the counters: after one more counter it costs one more', () => {
    let s = activate(board(1, 3));
    expect(tappedLands(s)).toBe(1);
    s = { ...s, objects: { ...s.objects, [on(s, 'Test Hungry Bones')]: { ...s.objects[on(s, 'Test Hungry Bones')]!, counters: { '+1/+1': 2 } } } };
    s = activate(s);
    expect(tappedLands(s)).toBe(3);
    expect(life(s, 'p1')).toBe(22);
  });
});

describe('edh-f-23 parser: the cost "Pay {1} for each <kind> counter on ~" (parser/lower/activation.ts#perCounterCostKind)', () => {
  const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
  const face = (text: string) => parseCard(synthetic('Test Card', 'Creature — Skeleton', text, { power: '1', toughness: '1' }), OPTS).faces[0]!;
  it('is {X} with X defined as the number of those counters on the source', () => {
    const f = face('Pay {1} for each charge counter on ~: Draw a card.');
    expect(fullyAutomated(f)).toBe(true);
    const j = JSON.stringify(f.abilities);
    expect(j).toContain('"cost":{"mana":[{"kind":"variable","name":"X"}]}');
    expect(j).toContain('"xIs":{"q":"counters","kind":"charge","on":{"ref":"self"},"asPayment":true}');
    // review: not the same JSON as a printed {X} ("{X}: ... X is the number of charge counters on ~."): that cost contains {X}, this one does not
    expect(JSON.stringify(face('{X}: Draw a card. X is the number of charge counters on ~.').abilities)).not.toContain('asPayment');
  });
  it('negatives: {2} for each, counters on another permanent, or the cost beside another part are not read this way', () => {
    for (const text of ['Pay {2} for each charge counter on ~: Draw a card.', 'Pay {1} for each charge counter on target artifact: Draw a card.', '{T}, Pay {1} for each charge counter on ~: Draw a card.', 'Pay {1} for each creature you control: Draw a card.']) {
      expect(JSON.stringify(face(text).abilities), text).not.toContain('"xIs"');
    }
  });
});
