/**
 * Commander group F, round edh-f-33: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases.
 *
 *   CR 614.1a, 614.6, 120.3, 104.3e   "If damage would be dealt to you, exile that many cards from your graveyard instead. If you can't, you lose the game." (Nefarious Lich): the
 *                                     damage never happens; that many cards of your choice leave your graveyard, or, when it holds fewer, you lose.
 *   CR 603.7a, 701.21a, 608.2c        "that creature's controller sacrifices it at end of combat. If the player does, they create a 0/2 colorless Wall artifact creature token with
 *                                     defender." (Basalt Golem): one delayed instruction; the token only when the creature was sacrificed, for the player who sacrificed it.
 *   CR 614.1a, 702.29a                "If a card that has a cycling ability would be put into your graveyard from anywhere and it wasn't cycled, exile it instead." (Abandoned
 *                                     Sarcophagus): every way to your graveyard but the discard that cycles the card.
 *   CR 113.6, 604.1, 702.34a          "As long as an opponent has three or more poison counters and ~ is in your graveyard, it has flashback {2}{G}." (Viral Spawning): the card
 *                                     has flashback only in the graveyard and only while the condition holds.
 *   CR 205.2a, 701.9a-b, 608.2c       "If two cards that share a card type are discarded this way, put two +1/+1 counters on ~." (Rowdy Crew): read from the two cards the
 *                                     random discard discarded.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId } from '../../../src/index';
import { act, advanceTo, castAuto, find, life, pass, scenario, zoneNames } from '../../m3/scenario';
import { card, cast, counters, full, resolveAll, settle, tokens } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers, tweak } from '../../m4/helpers';

describe('CR 614.1a, 614.6, 120.3, 104.3e: "If damage would be dealt to you, exile that many cards from your graveyard instead. If you can\'t, you lose the game." (Nefarious Lich)', () => {
  const LICH = card('Test Grave Pact Keeper', 'Enchantment', "If damage would be dealt to you, exile that many cards from your graveyard instead. If you can't, you lose the game.");
  const BURN = card('Test Self Burn', 'Sorcery', 'Test Self Burn deals 3 damage to you.');
  const DRAIN = card('Test Self Drain', 'Sorcery', 'You lose 3 life.');
  const yard = (n: number): string[] => Array(n).fill('Plains');
  const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  const start = (n: number, spell: string, lich = true): GameState =>
    advanceTo(scenario([], { defs: [LICH, BURN, DRAIN, PLAINS], p1: { battlefield: lich ? ['Test Grave Pact Keeper'] : [], graveyard: yard(n), hand: [spell] } }), 1, 'main1');
  it('is full', () => expect(full(LICH), JSON.stringify(LICH.automation)).toBe(true));
  it('3 damage with five cards in the graveyard: three of them are exiled, no life is lost, the game goes on', () => {
    const s = resolveAll(cast(start(5, 'Test Self Burn'), 'Test Self Burn'));
    expect(life(s, 'p1')).toBe(20);
    expect(zoneNames(s, 'graveyard', 'p1').filter((n) => n === 'Plains').length).toBe(2);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length).toBe(3);
    expect(s.players.find((p) => p.id === "p1")!.hasLost).toBe(false);
  });
  it('3 damage with exactly three cards: all three are exiled (the spell is not in the graveyard yet), the game goes on', () => {
    const s = resolveAll(cast(start(3, 'Test Self Burn'), 'Test Self Burn'));
    expect(zoneNames(s, 'graveyard', 'p1').filter((n) => n === 'Plains').length).toBe(0);
    expect(s.players.find((p) => p.id === "p1")!.hasLost).toBe(false);
  });
  it('3 damage with two cards: you cannot, you lose the game; the two cards are exiled (as much as possible, CR 609.3; review) and no damage is dealt', () => {
    const s = resolveAll(cast(start(2, 'Test Self Burn'), 'Test Self Burn'));
    expect(s.players.find((p) => p.id === "p1")!.hasLost).toBe(true);
    expect(life(s, 'p1')).toBe(20);
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1').length).toBe(2);
  });
  it('negative: loss of life is not damage: nothing is exiled and the life is lost', () => {
    const s = resolveAll(cast(start(5, 'Test Self Drain'), 'Test Self Drain'));
    expect(life(s, 'p1')).toBe(17);
    expect(zoneNames(s, 'graveyard', 'p1').filter((n) => n === 'Plains').length).toBe(5);
  });
  it('negative: without the enchantment the damage is dealt', () => {
    const s = resolveAll(cast(start(5, 'Test Self Burn', false), 'Test Self Burn'));
    expect(life(s, 'p1')).toBe(17);
  });
});

describe('CR 603.7a, 701.21a, 608.2c, 111.1: "that creature\'s controller sacrifices it at end of combat. If the player does, they create a 0/2 colorless Wall artifact creature token with defender." (Basalt Golem)', () => {
  const GOLEM = card('Test Stone Grinder', 'Artifact Creature — Golem', "Whenever Test Stone Grinder becomes blocked by a creature, that creature's controller sacrifices it at end of combat. If the player does, they create a 1/3 colorless Wall artifact creature token with defender.", ['2', '4']);
  const TOUGH = card('Test Tough Guard', 'Creature — Soldier', '', ['1', '6']);
  const FRAIL = card('Test Frail Guard', 'Creature — Soldier', '', ['1', '1']);
  const D = [GOLEM, TOUGH, FRAIL];
  const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
  const on = (s: GameState, name: string, player: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && s.objects[id]!.controller === player)!;
  const has = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name);
  it('is full', () => expect(full(GOLEM), JSON.stringify(GOLEM.automation)).toBe(true));
  /** The Golem attacks, these creatures of p2 block it; played to the second main phase. */
  const fight = (blockers: string[], p2: string[] = blockers): { blocked: GameState; after: GameState } => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Stone Grinder'] }, p2: { battlefield: p2 } }));
    s = toDeclareBlockers(declareAttackers(s, [[on(s, 'Test Stone Grinder', 'p1')]]));
    const theirs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && blockers.includes(nameOf(s, id))).slice(0, blockers.length);
    s = declareBlockers(s, theirs.map((b) => [b, on(s, 'Test Stone Grinder', 'p1')] as [ObjectId, ObjectId]));
    const blocked = resolveAll(s);
    let after = blocked;
    for (let guard = 0; guard < 40 && !after.result && after.turn.step !== 'main2' && after.turn.step !== 'end'; guard++) after = resolveAll(pass(after));
    return { blocked, after };
  };
  it('the blocker survives combat: nothing happens when the ability resolves; at end of combat its controller sacrifices it and creates the Wall', () => {
    const { blocked, after } = fight(['Test Tough Guard']);
    expect(blocked.turn.step).toBe('declareBlockers');
    expect(has(blocked, 'Test Tough Guard')).toBe(true);
    expect(tokens(blocked, 'p2').length).toBe(0);
    expect(has(after, 'Test Tough Guard')).toBe(false);
    expect(tokens(after, 'p2').length).toBe(1);
    expect(tokens(after, 'p1').length).toBe(0);
    const wall = after.objects[tokens(after, 'p2')[0]!]!;
    expect(after.defs[wall.defId]!.name).toBe('Wall Token');
  });
  it('negative: the blocker dies in combat: it cannot be sacrificed at end of combat, so no token is created (CR 608.2c "if the player does")', () => {
    const { after } = fight(['Test Frail Guard']);
    expect(has(after, 'Test Frail Guard')).toBe(false);
    expect(tokens(after, 'p2').length).toBe(0);
  });
  it('negative: not blocked: nothing is sacrificed and no token is created', () => {
    const { after } = fight([], ['Test Tough Guard']);
    expect(has(after, 'Test Tough Guard')).toBe(true);
    expect(tokens(after, 'p2').length).toBe(0);
  });
  it('two blockers: each is sacrificed by its controller, one token for each', () => {
    const { after } = fight(['Test Tough Guard', 'Test Tough Guard']);
    expect(has(after, 'Test Tough Guard')).toBe(false);
    expect(tokens(after, 'p2').length).toBe(2);
  });
});

describe('CR 614.1a, 702.29a: "If a card that has a cycling ability would be put into your graveyard from anywhere and it wasn\'t cycled, exile it instead." (Abandoned Sarcophagus)', () => {
  const TOMB = card('Test Dusty Tomb', 'Artifact', "If a card that has a cycling ability would be put into your graveyard from anywhere and it wasn't cycled, exile it instead.");
  const CYCLER = card('Test Sand Drake', 'Creature — Drake', 'Flying\nCycling {0}', ['2', '2']);
  const LANDCYCLER = card('Test Dune Beast', 'Creature — Beast', 'Plainscycling {0}', ['4', '4']);
  const PLAIN = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const RUMMAGE = card('Test Rummage', 'Sorcery', 'Discard a card.');
  const WRATH = card('Test Sweep', 'Sorcery', 'Destroy all creatures.');
  const CYCLE_SPELL = card('Test Sand Bolt', 'Sorcery', 'You gain 1 life.\nCycling {0}');
  const PLAINS = card('Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  const D = [TOMB, CYCLER, LANDCYCLER, PLAIN, RUMMAGE, WRATH, CYCLE_SPELL, PLAINS];
  const inYard = (s: GameState, name: string, player = 'p1'): boolean => zoneNames(s, 'graveyard', player).includes(name);
  const inExile = (s: GameState, name: string): boolean => s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === name);
  const start = (zones: { hand?: string[]; battlefield?: string[]; p2hand?: string[] }, tomb = true): GameState =>
    advanceTo(scenario([], { defs: D, p1: { battlefield: [...(tomb ? ['Test Dusty Tomb'] : []), ...(zones.battlefield ?? [])], hand: zones.hand ?? [] }, p2: { hand: zones.p2hand ?? [] } }), 1, 'main1');
  const cycle = (s: GameState, name: string, player = 'p1'): GameState => {
    const id = find(s, name, 'hand', player);
    const key = activatedAbilities(s, s.objects[id]!).find((a) => a.def.prov?.by === 'keyword' && a.def.prov.id === 'cycling')!.key;
    return resolveAll(settle(act(s, { type: 'activate', player, source: id, ability: key })));
  };
  it('is full', () => expect(full(TOMB), JSON.stringify(TOMB.automation)).toBe(true));
  it('cycling the card puts it into the graveyard: it was cycled, so it is not exiled; a card is drawn', () => {
    const s0 = start({ hand: ['Test Sand Drake'] });
    const s = cycle(s0, 'Test Sand Drake');
    expect(inYard(s, 'Test Sand Drake')).toBe(true);
    expect(inExile(s, 'Test Sand Drake')).toBe(false);
    expect(s.zones.hand.p1!.length).toBe(1);
  });
  it('typecycling is cycling too (CR 702.29e): the landcycled card goes to the graveyard', () => {
    const s = cycle(start({ hand: ['Test Dune Beast'] }), 'Test Dune Beast');
    expect(inYard(s, 'Test Dune Beast')).toBe(true);
    expect(inExile(s, 'Test Dune Beast')).toBe(false);
  });
  it('discarded by an effect: not cycled, exiled instead', () => {
    const s = resolveAll(cast(start({ hand: ['Test Rummage', 'Test Sand Drake'] }), 'Test Rummage'));
    expect(inYard(s, 'Test Sand Drake')).toBe(false);
    expect(inExile(s, 'Test Sand Drake')).toBe(true);
    expect(inYard(s, 'Test Rummage')).toBe(true);
  });
  it('review: a card with typecycling discarded by an effect is exiled too (typecycling is a cycling ability, CR 702.29e)', () => {
    const s = resolveAll(cast(start({ hand: ['Test Rummage', 'Test Dune Beast'] }), 'Test Rummage'));
    expect(inYard(s, 'Test Dune Beast')).toBe(false);
    expect(inExile(s, 'Test Dune Beast')).toBe(true);
  });
  it('dying: the creature with cycling is exiled, the one without goes to the graveyard', () => {
    const s = resolveAll(cast(start({ hand: ['Test Sweep'], battlefield: ['Test Sand Drake', 'Test Plain Bear'] }), 'Test Sweep'));
    expect(inExile(s, 'Test Sand Drake')).toBe(true);
    expect(inYard(s, 'Test Sand Drake')).toBe(false);
    expect(inYard(s, 'Test Plain Bear')).toBe(true);
  });
  it('a resolving spell with cycling is exiled (it was cast, not cycled)', () => {
    const s = resolveAll(cast(start({ hand: ['Test Sand Bolt'] }), 'Test Sand Bolt'));
    expect(life(s, 'p1')).toBe(21);
    expect(inExile(s, 'Test Sand Bolt')).toBe(true);
    expect(inYard(s, 'Test Sand Bolt')).toBe(false);
  });
  it("negative: only your graveyard: an opponent's card with cycling that they discard goes to their graveyard", () => {
    let s = advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Dusty Tomb'] }, p2: { hand: ['Test Rummage', 'Test Sand Drake'] } }), 2, 'main1');
    s = resolveAll(cast(s, 'Test Rummage', {}, 'p2'));
    expect(inYard(s, 'Test Sand Drake', 'p2')).toBe(true);
    expect(inExile(s, 'Test Sand Drake')).toBe(false);
  });
  it('negative: without the artifact a discarded card with cycling goes to the graveyard', () => {
    const s = resolveAll(cast(start({ hand: ['Test Rummage', 'Test Sand Drake'] }, false), 'Test Rummage'));
    expect(inYard(s, 'Test Sand Drake')).toBe(true);
  });
});

describe('CR 113.6, 604.1, 702.34a: "As long as an opponent has three or more poison counters and ~ is in your graveyard, it has flashback {2}{G}." (Viral Spawning)', () => {
  const SPORES = card('Test Spore Burst', 'Sorcery', 'You gain 2 life.\nAs long as an opponent has three or more poison counters and Test Spore Burst is in your graveyard, it has flashback {2}{G}.', undefined, '{G}');
  const FOREST = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
  const D = [SPORES, FOREST];
  const start = (poison: number, where: 'graveyard' | 'hand' = 'graveyard', lands = 3): GameState =>
    tweak(advanceTo(scenario([], { defs: D, p1: { battlefield: Array(lands).fill('Forest'), [where]: ['Test Spore Burst'] } }), 1, 'main1'), (s) => { s.players.find((p) => p.id === 'p2')!.poison = poison; });
  const inExile = (s: GameState): boolean => s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Spore Burst');
  it('is full', () => expect(full(SPORES), JSON.stringify(SPORES.automation)).toBe(true));
  it('an opponent has three poison counters: it is cast from the graveyard for {2}{G} (three lands tapped) and exiled as it resolves (CR 702.34a)', () => {
    const s = resolveAll(castAuto(start(3), 'Test Spore Burst', { method: 'flashback' }));
    expect(life(s, 'p1')).toBe(22);
    expect(inExile(s)).toBe(true);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length).toBe(3);
  });
  it('negative: an opponent has two poison counters: it has no flashback', () => {
    expect(() => castAuto(start(2), 'Test Spore Burst', { method: 'flashback' })).toThrow();
  });
  it('negative: your own poison counters do not count', () => {
    const s0 = tweak(start(0), (s) => { s.players.find((p) => p.id === 'p1')!.poison = 5; });
    expect(() => castAuto(s0, 'Test Spore Burst', { method: 'flashback' })).toThrow();
  });
  it('negative: {2}{G} is the cost: two lands are not enough', () => {
    expect(() => castAuto(start(3, 'graveyard', 2), 'Test Spore Burst', { method: 'flashback' })).toThrow();
  });
  it('from the hand it is cast for its mana cost and goes to the graveyard (it has flashback only in the graveyard)', () => {
    const s = resolveAll(cast(start(3, 'hand'), 'Test Spore Burst'));
    expect(life(s, 'p1')).toBe(22);
    expect(inExile(s)).toBe(false);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Spore Burst');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length).toBe(1);
  });
});

describe('CR 205.2a, 701.9a-b, 608.2c: "draw three cards, then discard two cards at random. If two cards that share a card type are discarded this way, put two +1/+1 counters on ~." (Rowdy Crew)', () => {
  const CREW = card('Test Loud Gang', 'Creature — Ogre', 'When Test Loud Gang enters, draw three cards, then discard two cards at random. If two cards that share a card type are discarded this way, put two +1/+1 counters on Test Loud Gang.', ['3', '3']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const RELIC = card('Test Plain Relic', 'Artifact', '');
  const CHARM = card('Test Plain Charm', 'Sorcery', 'You gain 1 life.');
  const GOLEM = card('Test Plain Golem', 'Artifact Creature — Golem', '', ['1', '1']);
  const D = [CREW, BEAR, RELIC, CHARM, GOLEM];
  const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
  /** The Gang is cast with an empty hand; `top` are the three cards it draws. */
  const enter = (top: string[]): GameState => resolveAll(cast(advanceTo(scenario([], { defs: D, p1: { hand: ['Test Loud Gang'], library: top } }), 1, 'main1'), 'Test Loud Gang'));
  const gang = (s: GameState): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Loud Gang')!;
  it('is full', () => expect(full(CREW), JSON.stringify(CREW.automation)).toBe(true));
  it('three creature cards drawn: whichever two are discarded share a card type: two +1/+1 counters; one card stays in hand', () => {
    const s = enter(['Test Plain Bear', 'Test Plain Bear', 'Test Plain Bear']);
    expect(zoneNames(s, 'graveyard', 'p1').filter((n) => n === 'Test Plain Bear').length).toBe(2);
    expect(s.zones.hand.p1!.length).toBe(1);
    expect(counters(s, gang(s), '+1/+1')).toBe(2);
  });
  it('an artifact creature shares a card type with a creature and with an artifact: two artifact creatures and a creature always share', () => {
    const s = enter(['Test Plain Golem', 'Test Plain Bear', 'Test Plain Golem']);
    expect(counters(s, gang(s), '+1/+1')).toBe(2);
  });
  it('negative: a creature, an artifact and a sorcery: no two share a card type, no counters whichever two are discarded', () => {
    const s = enter(['Test Plain Bear', 'Test Plain Relic', 'Test Plain Charm']);
    expect(s.zones.graveyard.p1!.length).toBe(2);
    expect(counters(s, gang(s), '+1/+1')).toBe(0);
  });
});
