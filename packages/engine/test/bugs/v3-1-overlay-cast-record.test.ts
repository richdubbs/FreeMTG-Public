/**
 * A card looked at as a spell on the stack before it is cast (the castCheck overlay, statics/rule-sources.ts#overlayAsSpell, and the "as you cast" view of
 * core/turn-effects.ts#lockAsCastGrants) is not a spell that was cast (CR 601.2a): its own "if this spell was kicked / bargained / foretold / cast from a
 * graveyard / X is ..." conditions are false and never throw; once cast, they read the spell's stack record as before (CR 702.33d, 702.166b, 601.2b).
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type Condition, type GameState } from '../../src/index';
import { getChars, hasKeyword } from '../../src/rules/characteristics';
import { charsViewOf, overlayAsSpell } from '../../src/statics/rule-sources';
import { evalCondition } from '../../src/statics/match';
import { act, find, scenario } from '../m3/scenario';
import { card, settle } from '../cloud/cmd3/helpers';
import { mpScenario } from '../m12/rules/helpers';

describe('a card looked at as a spell before it is cast has no cast record to read', () => {
  it('Molten Disaster in hand with Flamekin Herald on the battlefield', () => {
    const s = mpScenario({ players: 3, cards: ['Molten Disaster', 'Mountain', 'Flamekin Herald'], zones: { p1: { hand: ['Molten Disaster'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Flamekin Herald'] } } });
    let acts: ReturnType<typeof legalActions> = [];
    expect(() => { acts = legalActions(s, 'p1'); }).not.toThrow();
    // the same choices as without the Herald (the overlay changes what the card could gain, not whether it is offered)
    const plain = mpScenario({ players: 3, cards: ['Molten Disaster', 'Mountain', 'Flamekin Herald'], zones: { p1: { hand: ['Molten Disaster'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } } });
    const md = (x: GameState) => find(x, 'Molten Disaster', 'hand', 'p1');
    const offered = (list: ReturnType<typeof legalActions>, x: GameState): boolean => list.some((a) => a.action.type === 'cast' && a.action.card === md(x));
    expect(offered(acts, s)).toBe(offered(legalActions(plain, 'p1'), plain));
    expect(offered(acts, s)).toBe(true);
  });

  it('Molten Disaster in the graveyard with Flamekin Herald on the battlefield (the soak game)', () => {
    const s = mpScenario({ players: 3, cards: ['Molten Disaster', 'Mountain', 'Flamekin Herald'], zones: { p1: { graveyard: ['Molten Disaster'], battlefield: ['Mountain', 'Flamekin Herald'] } } });
    expect(() => legalActions(s, 'p1')).not.toThrow();
  });

  it('the overlay record is complete and says nothing was announced or paid', () => {
    const s = mpScenario({ players: 3, cards: ['Molten Disaster', 'Mountain', 'Flamekin Herald'], zones: { p1: { hand: ['Molten Disaster'], battlefield: ['Mountain', 'Flamekin Herald'] } } });
    const md = find(s, 'Molten Disaster', 'hand', 'p1');
    const o = overlayAsSpell(s, md, 'p1').objects[md]!;
    expect(o.zone).toBe('stack');
    expect(o.stack).toBeUndefined();
    expect(o.cast).toEqual({ costsPaid: {}, from: 'hand', turn: s.turn.number });
  });

  // every form of the "if this spell was ..." condition, read of a card on the stack without its stack record: with the complete record and with the half
  // record the overlay used to build ({ from } only); each is false (not cast) and none throws
  const CONDS: Condition[] = [
    { cond: 'wasCast' }, { cond: 'wasCast', kicked: true }, { cond: 'wasCast', kicked: false }, { cond: 'wasCast', kicked: 'kicker' },
    { cond: 'wasCast', via: 'bargain' }, { cond: 'wasCast', via: 'foretell' }, { cond: 'wasCast', via: 'flashback' }, { cond: 'wasCast', from: 'graveyard' },
    { cond: 'wasCast', from: 'hand' }, { cond: 'wasCast', xAtLeast: 1 }, { cond: 'wasCast', by: 'you' }, { cond: 'wasCast', spent: { color: 'R', atLeast: 1 } },
  ];
  it.each(['complete', 'half'] as const)('every wasCast form is false for a card not cast yet (%s record)', (kind) => {
    const s = mpScenario({ players: 3, cards: ['Molten Disaster', 'Mountain', 'Flamekin Herald'], zones: { p1: { graveyard: ['Molten Disaster'], battlefield: ['Mountain', 'Flamekin Herald'] } } });
    const md = find(s, 'Molten Disaster', 'graveyard', 'p1');
    let v: GameState = overlayAsSpell(s, md, 'p1');
    if (kind === 'half') v = { ...v, objects: { ...v.objects, [md]: { ...v.objects[md]!, cast: { from: 'graveyard' } as never } } };
    const all = charsViewOf(v);
    for (const c of CONDS) expect(evalCondition({ s: v, all, source: md, controller: 'p1' }, c), JSON.stringify(c)).toBe(false);
    expect(() => getChars(v, md)).not.toThrow();
    expect(hasKeyword(getChars(v, md), 'split second')).toBe(false);
  });
});

describe('the "as you cast" view of a spell being cast (a grant "as you cast them" on the battlefield)', () => {
  const SAGE = card('Test Ash Sage', 'Creature — Elemental Sorcerer', 'Creature spells you cast gain offspring {2} as you cast them.', ['2', '2']);
  const BEAR = card('Test Kicked Bear', 'Creature — Bear', 'Kicker {1}\nIf this spell was kicked, it has split second.', ['2', '2'], '{1}');
  const HERALD_LIKE = 'Flamekin Herald'; // a permanent whose continuous effect reaches spells on the stack (the castCheck overlay is built)
  const setup = (bf: string[]): GameState => scenario(['Plains', HERALD_LIKE], { defs: [SAGE, BEAR], p1: { battlefield: [...bf, 'Plains', 'Plains', 'Plains', 'Plains'], hand: ['Test Kicked Bear'] } });

  it('is automated', () => {
    expect(SAGE.automation.level).toBe('full');
    expect(BEAR.automation.level).toBe('full');
  });
  for (const bf of [['Test Ash Sage'], [HERALD_LIKE], ['Test Ash Sage', HERALD_LIKE]]) {
    it(`with ${bf.join(' and ')}: listing and casting do not throw; kicked it has split second, not kicked it does not`, () => {
      const s = setup(bf);
      expect(() => legalActions(s, 'p1')).not.toThrow();
      for (const kick of [true, false]) {
        const bear = find(s, 'Test Kicked Bear', 'hand', 'p1');
        let t: GameState = s;
        expect(() => { t = settle(act(s, { type: 'cast', player: 'p1', card: bear }), { yes: kick }); }).not.toThrow();
        const onStack = t.zones.stack.find((id) => t.objects[id]?.defId === BEAR.id || t.objects[id]?.defId === s.objects[bear]!.defId);
        expect(onStack).toBeDefined();
        expect(t.objects[onStack!]!.stack!.costsPaid.kicked ?? 0).toBe(kick ? 1 : 0);
        expect(hasKeyword(getChars(t, onStack!), 'split second')).toBe(kick);
        expect(() => legalActions(t, 'p1')).not.toThrow();
      }
    });
  }
});
