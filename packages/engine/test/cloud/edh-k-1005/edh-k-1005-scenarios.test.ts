/**
 * Commander group E, round edh-k-1005 (the last cards): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Alice (p1) is the active player of turn 1, Bob (p2) the opponent. CR cites from memory, unverified.
 *
 *   CR 701.20a, 701.20e, 205.4a, 205.3i  "You may reveal a planeswalker or basic Plains card from among them and put it into your hand." (Worzel, the Protector)
 *   CR 118.9, 601.2b, 500.1, 608.2c      "Once during each of your turns, you may pay {0} rather than pay the mana cost for a spell you cast from exile." and "that player exiles that many cards from the top of their library. You may play those cards this turn." (Dragon's Smile)
 *   CR 111.4, 111.3, 202.3, 702.9a       "Create ten Scryb Sprites tokens." (Worzel, the Protector): a {G} 1/1 green Faerie with flying
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { legalActions } from '../../../src/index';
import { act, answer, card, cast, find, full, passBoth, resolveAll, scenario } from '../r5-cost/support';
import { pass } from '../../m3/scenario';
import { attackWith } from '../r4-cost/support';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const tokensOf = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && nameOf(s, id) === name);

describe('CR 701.20a, 701.20e, 205.4a: "You may reveal a planeswalker or basic Plains card from among them and put it into your hand."', () => {
  const SPELL = card('Test Delve', 'Sorcery', 'Look at the top six cards of your library. You may reveal a planeswalker or basic Plains card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.');
  const SPELL_LAND = card('Test Delve Land', 'Sorcery', 'Look at the top four cards of your library. You may reveal a creature or basic land card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const WALKER = card('Test Walker', 'Legendary Planeswalker — Test', '+1: You gain 1 life.', '{0}');
  const defs = [SPELL, SPELL_LAND, BEAR, WALKER];
  const library = ['Test Bear', 'Forest', 'Plains', 'Test Walker', 'Island', 'Test Bear', 'Mountain', 'Mountain'];
  const options = (s: GameState): string[] => (s.pending as unknown as { options: ObjectId[] }).options.map((id) => nameOf(s, id)).sort();
  it('is fully automated', () => { expect(full(SPELL)).toBe(true); expect(full(SPELL_LAND)).toBe(true); });
  it('offers only the planeswalker and the basic Plains among the top six (not the creature, the Forest, the Island), and the chosen one goes to the hand', () => {
    const s1 = passBoth(cast(scenario(['Plains', 'Forest', 'Island', 'Mountain'], { defs, p1: { hand: ['Test Delve'], library } }), 'Test Delve'));
    expect(s1.pending!.kind).toBe('chooseObjects');
    expect(options(s1)).toEqual(['Plains', 'Test Walker']);
    const pick = (s1.pending as unknown as { options: ObjectId[] }).options.find((id) => nameOf(s1, id) === 'Test Walker')!;
    const s = resolveAll(answer(s1, { kind: 'chooseObjects', ids: [pick] }));
    expect(s.zones.hand.p1!.map((id) => nameOf(s, id))).toEqual(['Test Walker']);
    expect(s.zones.library.p1!.slice(-5).map((id) => nameOf(s, id)).sort()).toEqual(['Forest', 'Island', 'Plains', 'Test Bear', 'Test Bear']);
  });
  it('negative: a card below the sixth is not offered (the seventh card is a Plains here)', () => {
    const s1 = passBoth(cast(scenario(['Plains', 'Forest', 'Island', 'Mountain'], { defs, p1: { hand: ['Test Delve'], library: ['Test Bear', 'Forest', 'Island', 'Island', 'Mountain', 'Mountain', 'Plains', 'Test Walker'] } }), 'Test Delve'));
    expect(s1.pending === null || s1.pending.kind !== 'chooseObjects' || options(s1).length === 0).toBe(true);
  });
  it('"creature or basic land": the creature and every basic land among the top four are offered, not a planeswalker', () => {
    const s1 = passBoth(cast(scenario(['Plains', 'Forest', 'Island', 'Mountain'], { defs, p1: { hand: ['Test Delve Land'], library: ['Test Walker', 'Forest', 'Test Bear', 'Test Walker'] } }), 'Test Delve Land'));
    expect(options(s1)).toEqual(['Forest', 'Test Bear']);
  });
});

describe('CR 111.4, 111.3, 202.3, 702.9a: "Create ten Scryb Sprites tokens."', () => {
  const SPELL = card('Test Hollow', 'Sorcery', 'Create ten Scryb Sprites tokens.');
  const ONE = card('Test Hollow One', 'Sorcery', 'Create a Scryb Sprites token.');
  it('is fully automated', () => { expect(full(SPELL)).toBe(true); expect(full(ONE)).toBe(true); });
  it('makes ten green 1/1 Faerie creature tokens with flying and mana value 1, under your control', () => {
    const s = resolveAll(cast(scenario([], { defs: [SPELL], p1: { hand: ['Test Hollow'] } }), 'Test Hollow'));
    const ts = tokensOf(s, 'Scryb Sprites');
    expect(ts).toHaveLength(10);
    const c = getChars(s, ts[0]!)!;
    expect([Number(c.power), Number(c.toughness)]).toEqual([1, 1]);
    expect(c.colors).toEqual(['G']);
    expect(c.subtypes).toEqual(['Faerie']);
    expect(c.manaValue).toBe(1);
    expect(c.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword))).toContain('flying');
    expect(ts.every((id) => s.objects[id]!.controller === 'p1')).toBe(true);
  });
  it('negative: another name is not read (a Scryb Gnome token stays manual)', () => {
    expect(full(card('Test Hollow Gnome', 'Sorcery', 'Create ten Scryb Gnome tokens.'))).toBe(false);
  });
});

describe('CR 303.4f, 303.4g, 702.5a, 614.1a, 119.3: "create a ... Aura Curse enchantment token ... attached to target opponent. The token has enchant player and \\"If enchanted player would lose life, they lose twice that much life instead.\\""', () => {
  const HEART = card('Test Heart', 'Legendary Creature — Angel Warrior', 'When Test Heart dies, create a legendary black Aura Curse enchantment token named Test Curse attached to target opponent. The token has enchant player and "If enchanted player would lose life, they lose twice that much life instead."', '{0}', ['2', '2']);
  const KILL = card('Test Kill', 'Instant', 'Destroy target creature.', '{0}');
  const DRAIN = card('Test Drain', 'Sorcery', 'Each player loses 3 life.', '{0}');
  const defs = [HEART, KILL, DRAIN];
  const lifeOf = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
  const attachedOf = (s: GameState, id: ObjectId): string | undefined => s.objects[id]!.attachedTo;
  const setup = () => scenario([], { defs, p1: { hand: ['Test Kill', 'Test Drain'], battlefield: ['Test Heart'] } });
  const dies = (s0: GameState): GameState => {
    const heart = find(s0, 'Test Heart', 'battlefield', 'p1');
    return resolveAll(cast(s0, 'Test Kill', { targets: [[{ kind: 'object', id: heart }]] }), { targets: [[{ kind: 'player', id: 'p2' }]] });
  };
  it('is fully automated', () => { expect(full(HEART)).toBe(true); });
  it('when it dies, an Aura Curse token named Test Curse enters attached to the opponent (not to a permanent), and that player then loses twice the life while its controller loses the plain amount', () => {
    const s = dies(setup());
    const [t] = tokensOf(s, 'Test Curse');
    expect(tokensOf(s, 'Test Curse')).toHaveLength(1);
    expect(attachedOf(s, t!)).toBe('p2');
    expect(s.objects[t!]!.controller).toBe('p1');
    const c = getChars(s, t!)!;
    expect(c.subtypes).toEqual(expect.arrayContaining(['Aura', 'Curse']));
    expect(c.supertypes).toContain('Legendary');
    const after = resolveAll(cast(s, 'Test Drain'));
    expect(lifeOf(s, 'p1') - lifeOf(after, 'p1')).toBe(3);
    expect(lifeOf(s, 'p2') - lifeOf(after, 'p2')).toBe(6);
  });
  it('negative: without the token a player loses the plain amount (no doubling for anybody)', () => {
    const s = setup();
    const after = resolveAll(cast(s, 'Test Drain'));
    expect(lifeOf(s, 'p2') - lifeOf(after, 'p2')).toBe(3);
  });
  it('negative: the token is not created at all when the creature dies with no opponent to target (the trigger has no legal target)', () => {
    const s0 = setup();
    const heart = find(s0, 'Test Heart', 'battlefield', 'p1');
    const s = resolveAll(cast({ ...s0, players: s0.players.map((p) => (p.id === 'p2' ? { ...p, hasLost: true } : p)) } as GameState, 'Test Kill', { targets: [[{ kind: 'object', id: heart }]] }));
    expect(tokensOf(s, 'Test Curse')).toHaveLength(0);
  });
});

describe('CR 118.9, 601.2b, 500.1, 608.2c: "that player exiles that many cards from the top of their library. You may play those cards this turn." and the once-a-turn {0} alternative cost for a spell cast from exile (Dragon\'s Smile)', () => {
  const SMILE = card('Test Grin', 'Artifact Creature — Construct', 'Once during each of your turns, you may pay {0} rather than pay the mana cost for a spell you cast from exile.\nWhenever Test Grin deals combat damage to a player, that player exiles that many cards from the top of their library. You may play those cards this turn.', '{0}', ['2', '2']);
  const COSTLY = card('Test Costly Gain', 'Sorcery', 'You gain 3 life.', '{3}{R}');
  const defs = [SMILE, COSTLY];
  const lifeOf = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
  const castAction = (s: GameState) => legalActions(s, 'p1').find((a) => a.kind === 'cast' && a.object !== undefined && nameOf(s, a.object) === 'Test Costly Gain')?.action;
  const run = () => {
    const s0 = scenario(['Plains'], { defs, p1: { battlefield: [{ name: 'Test Grin', since: -1 }] }, p2: { library: ['Test Costly Gain', 'Test Costly Gain', 'Plains'] } });
    return attackWith(s0, [find(s0, 'Test Grin', 'battlefield', 'p1')]);
  };
  it('is fully automated', () => { expect(full(SMILE)).toBe(true); });
  it('the damaged player exiles as many cards as the damage dealt (2); the attacker casts one for {0} with no mana at all, and the second one is not castable (its price is paid in full, and there is none)', () => {
    const s = run();
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p2')).toHaveLength(2);
    const a = castAction(s);
    expect(a).toBeDefined();
    const after = resolveAll(act(s, a!));
    expect(lifeOf(after, 'p1')).toBe(lifeOf(s, 'p1') + 3);
    expect(castAction(after)).toBeUndefined();
  });
  it('negative: the permission lasts this turn only (next turn neither exiled card can be cast)', () => {
    const s = run();
    let n = s;
    for (let i = 0; i < 80 && n.turn.number === s.turn.number; i++) n = pass(n);
    expect(n.turn.number).toBeGreaterThan(s.turn.number);
    expect(castAction(n)).toBeUndefined();
  });
});
