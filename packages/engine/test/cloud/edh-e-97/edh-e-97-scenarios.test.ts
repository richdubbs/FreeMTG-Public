/**
 * Commander group E, round edh-e-97 (leftovers of lists edh-e-82 and edh-e-84): the round's mechanisms played through the engine with synthetic cards (invented names,
 * design 6.10), compiled by the game's default compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case.
 * CR cites from memory: listed as unverified in the round's record.
 *
 *   CR 701.8a, 608.2c, 608.2e, 406.1, 601.2, 118.9    "Destroy target artifact or creature you don't control. If that permanent is destroyed this way, its controller exiles cards from the top of their library until they exile a nonland card, then they may cast that card without paying its mana cost." (Transforming Flourish)
 *   CR 406.1, 601.2a, 118.9, 202.3, 608.2c  "Whenever ~ attacks, exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if it's a spell with mana value less than or equal to ~'s power. Put the exiled cards not cast this way on the bottom of your library in a random order." (Ryan Sinclair)
 *   CR 205.1b, 613.4b, 122.1, 701.23a  "Search your library for a basic land card, put it onto the battlefield tapped, then shuffle. That land becomes a 0/0 green and blue Fractal creature that's still a land. Put a +1/+1 counter on it for each land you had enter ..." (Emergent Sequence)
 *   CR 608.2c, 608.2f, 701.20a, 701.24a, 205.2a   "For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a card that shares a card type with it, puts that card onto the battlefield, then shuffles." (Chaotic Transformation)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { answer, card, cast, drive, full, passBoth, resolveAll, scenario, obj, find, act } from '../r3-cost/support';
import { passUntil } from '../../m12/rules/helpers';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: PlayerId): string[] => s.zones[zone][p]!.map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => names(s, 'library', p).filter((n) => n.startsWith('Test '));
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id));
const bf = (s: GameState, p: PlayerId): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => nameOf(s, id)).filter((n) => n.startsWith('Test '));
const idOn = (s: GameState, p: PlayerId, name: string): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.controller === p && nameOf(s, id) === name)!;

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const BIGBEAR = card('Test Big Bear', 'Creature — Bear', '', '{5}', ['5', '5']);
const RELIC = card('Test Relic', 'Artifact', '');
const OTHER_RELIC = card('Test Other Relic', 'Artifact', '');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', '{3}', ['3', '3']);
const FOREST = card('Test Forest', 'Land', '');
const SHRINE = card('Test Shrine', 'Enchantment', '');

describe('"For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a card that shares a card type with it, puts that card onto the battlefield, then shuffles." (CR 608.2c, 608.2f, 701.20a, 205.2a; Chaotic Transformation)', () => {
  const SPELL = card('Test Chaos Change', 'Sorcery', 'Exile up to one target artifact, up to one target creature, up to one target enchantment, up to one target planeswalker, and/or up to one target land. For each permanent exiled this way, its controller reveals cards from the top of their library until they reveal a card that shares a card type with it, puts that card onto the battlefield, then shuffles.');
  const defs = [SPELL, BEAR, BIGBEAR, RELIC, OTHER_RELIC, GOLEM, FOREST, SHRINE];
  const start = (lib1: string[], lib2: string[], bf1: string[] = ['Test Relic'], bf2: string[] = ['Test Bear']) =>
    scenario([], { p1: { hand: ['Test Chaos Change'], battlefield: bf1, library: lib1 }, p2: { battlefield: bf2, library: lib2 }, defs });
  /** one target per spec, in order: artifact, creature, enchantment, planeswalker, land (an empty list for "up to one" left unused) */
  const targets = (...ids: (ObjectId | null)[]) => [ids.map((id) => (id === null ? [] : [obj(id)]))].flat();
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('each exiled permanent\'s controller reveals from their own library until a card shares a card type with it and puts it onto the battlefield under their control: an artifact for the artifact, a creature for the creature', () => {
    const s0 = start(['Test Forest', 'Test Other Relic', 'Test Relic'], ['Test Shrine', 'Test Big Bear', 'Test Bear']);
    const s = resolveAll(cast(s0, 'Test Chaos Change', { targets: targets(idOn(s0, 'p1', 'Test Relic'), idOn(s0, 'p2', 'Test Bear'), null, null, null) }));
    expect(exiled(s).sort()).toEqual(['Test Bear', 'Test Relic']);
    expect(bf(s, 'p1')).toEqual(['Test Other Relic']); // the land before it was revealed and shuffled back
    expect(bf(s, 'p2')).toEqual(['Test Big Bear']);
    expect(lib(s, 'p1').sort()).toEqual(['Test Forest', 'Test Relic']);
    expect(lib(s, 'p2').sort()).toEqual(['Test Bear', 'Test Shrine']);
  });
  it('an artifact creature is matched by a card that shares either of its types: the first creature card or artifact card revealed enters', () => {
    const s0 = start(['Test Forest', 'Test Bear', 'Test Other Relic'], [], ['Test Golem'], []);
    const s = resolveAll(cast(s0, 'Test Chaos Change', { targets: targets(idOn(s0, 'p1', 'Test Golem'), null, null, null, null) }));
    expect(bf(s, 'p1')).toEqual(['Test Bear']);
    expect(lib(s, 'p1').sort()).toEqual(['Test Forest', 'Test Other Relic']);
  });
  it('the negative case: a controller whose library has no card sharing a type gets nothing (the library is revealed to its end and shuffled), the other one still does', () => {
    const s0 = start(['Test Forest', 'Test Shrine'], ['Test Big Bear'], ['Test Relic'], ['Test Bear']);
    const s = resolveAll(cast(s0, 'Test Chaos Change', { targets: targets(idOn(s0, 'p1', 'Test Relic'), idOn(s0, 'p2', 'Test Bear'), null, null, null) }));
    expect(bf(s, 'p1')).toEqual([]);
    expect(bf(s, 'p2')).toEqual(['Test Big Bear']);
    expect(lib(s, 'p1').sort()).toEqual(['Test Forest', 'Test Shrine']);
  });
  it('the negative case: with no target chosen (every "up to one" at zero) nothing is exiled and nothing is revealed', () => {
    const s0 = start(['Test Other Relic'], ['Test Big Bear']);
    const s = resolveAll(cast(s0, 'Test Chaos Change', { targets: targets(null, null, null, null, null) }));
    expect(exiled(s)).toEqual([]);
    expect(bf(s, 'p1')).toEqual(['Test Relic']);
    expect(lib(s, 'p1')).toEqual(['Test Other Relic']);
  });
});

describe('"Destroy target artifact or creature you don\'t control. If that permanent is destroyed this way, its controller exiles cards ... until they exile a nonland card, then they may cast that card without paying its mana cost." (CR 701.8a, 608.2c, 406.1, 601.2, 118.9; Transforming Flourish)', () => {
  const SPELL = card('Test Flourish', 'Instant', "Destroy target artifact or creature you don't control. If that permanent is destroyed this way, its controller exiles cards from the top of their library until they exile a nonland card, then they may cast that card without paying its mana cost.");
  const INDESTRUCTIBLE = card('Test Rock', 'Creature — Golem', 'Indestructible', '{0}', ['1', '4']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
  const defs = [SPELL, BEAR, OGRE, RELIC, FOREST, INDESTRUCTIBLE];
  const start = (target: string, lib2: string[]) => scenario([], { p1: { hand: ['Test Flourish'] }, p2: { battlefield: [target], library: lib2 }, defs });
  const go = (s0: GameState, yes: boolean): GameState => {
    const t = s0.zones.battlefield.find((id) => s0.objects[id]!.controller === 'p2' && nameOf(s0, id).startsWith('Test '))!;
    return resolveAll(cast(s0, 'Test Flourish', { targets: [[obj(t)]] }), { yes: [yes] });
  };
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('the destroyed permanent\'s controller exiles from THEIR library until a nonland card and may cast it without paying: the lands before it stay in exile, the card enters under their control', () => {
    const s = go(start('Test Bear', ['Test Forest', 'Test Forest', 'Test Ogre', 'Test Relic']), true);
    expect(names(s, 'graveyard', 'p2')).toEqual(['Test Bear']);
    expect(bf(s, 'p2')).toEqual(['Test Ogre']);
    expect(bf(s, 'p1')).toEqual([]);
    expect(exiled(s)).toEqual(['Test Forest', 'Test Forest']); // not cast, not returned: the card stays where the exile left it (no "put the rest" in this wording)
    expect(lib(s, 'p2')).toEqual(['Test Relic']);
  });
  it('declining: the nonland card it stopped at stays in exile, nothing enters', () => {
    const s = go(start('Test Bear', ['Test Forest', 'Test Ogre']), false);
    expect(bf(s, 'p2')).toEqual([]);
    expect(exiled(s).sort()).toEqual(['Test Forest', 'Test Ogre']);
  });
  it('the negative case: an indestructible permanent is not destroyed, so nothing is exiled and nothing is cast', () => {
    const s = go(start('Test Rock', ['Test Forest', 'Test Ogre']), true);
    expect(names(s, 'graveyard', 'p2')).toEqual([]);
    expect(exiled(s)).toEqual([]);
    expect(lib(s, 'p2')).toEqual(['Test Forest', 'Test Ogre']);
    expect(bf(s, 'p2')).toEqual(['Test Rock']);
  });
  it('an artifact works the same (the card is "that permanent")', () => {
    const s = go(start('Test Relic', ['Test Ogre']), true);
    expect(names(s, 'graveyard', 'p2')).toEqual(['Test Relic']);
    expect(bf(s, 'p2')).toEqual(['Test Ogre']);
  });
});

describe('"Search your library for a basic land card, put it onto the battlefield tapped, then shuffle. That land becomes a 0/0 green and blue Fractal creature that\'s still a land. Put a +1/+1 counter on it for each land you had enter the battlefield under your control this turn." (CR 205.1b, 613.4b, 122.1, 701.23a; Emergent Sequence)', () => {
  const SPELL = card('Test Sequence', 'Sorcery', "Search your library for a basic land card, put it onto the battlefield tapped, then shuffle. That land becomes a 0/0 green and blue Fractal creature that's still a land. Put a +1/+1 counter on it for each land you had enter the battlefield under your control this turn.");
  const BASIC = card('Test Marsh', 'Basic Land — Swamp', '');
  const defs = [SPELL, BASIC, BEAR];
  const start = (bf1: string[] = []) => scenario([], { p1: { hand: ['Test Sequence'], battlefield: bf1, library: ['Test Bear', 'Test Marsh'] }, p2: {}, defs });
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  const fetch = (s0: GameState): GameState => resolveAll(cast(s0, 'Test Sequence'), { objects: [[find(s0, 'Test Marsh', 'library', 'p1')]] });
  it('the land it fetched is a 1/1 green and blue Fractal creature that is still a land (it is the one land that entered this turn), and keeps its land type', () => {
    const s = fetch(start());
    const id = s.zones.battlefield.find((x) => nameOf(s, x) === 'Test Marsh')!;
    const c = getChars(s, id);
    expect(c.types).toEqual(expect.arrayContaining(['Land', 'Creature']));
    expect(c.subtypes).toEqual(expect.arrayContaining(['Swamp', 'Fractal']));
    expect(c.colors.slice().sort()).toEqual(['G', 'U']);
    expect([c.power, c.toughness]).toEqual(['1', '1']);
    expect(s.objects[id]!.tapped).toBe(true);
    expect(s.objects[id]!.counters['+1/+1']).toBe(1);
  });
  it('a land that entered earlier this turn counts too: the fetched land is 2/2', () => {
    const s0 = scenario([], { p1: { hand: ['Test Sequence', 'Test Marsh'], library: ['Test Bear', 'Test Marsh'] }, p2: {}, defs });
    const s1 = act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Test Marsh', 'hand', 'p1') } as never);
    const s = fetch(s1);
    const fetched = s.zones.battlefield.filter((x) => nameOf(s, x) === 'Test Marsh').find((x) => getChars(s, x).types.includes('Creature'))!;
    expect([getChars(s, fetched).power, getChars(s, fetched).toughness]).toEqual(['2', '2']);
    const played = s.zones.battlefield.filter((x) => nameOf(s, x) === 'Test Marsh' && x !== fetched);
    expect(played.length).toBe(1);
    expect(getChars(s, played[0]!).types).not.toContain('Creature'); // only the fetched land becomes a creature
  });
  it('the negative case: with no basic land card in the library nothing becomes a creature and no counter is put anywhere', () => {
    const s0 = scenario([], { p1: { hand: ['Test Sequence'], library: ['Test Bear'] }, p2: {}, defs });
    const s = resolveAll(cast(s0, 'Test Sequence'));
    expect(s.zones.battlefield.filter((x) => getChars(s, x).types.includes('Creature'))).toEqual([]);
  });
});

describe('"Whenever ~ attacks, exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if it\'s a spell with mana value less than or equal to ~\'s power. Put the exiled cards not cast this way on the bottom of your library in a random order." (CR 406.1, 601.2a, 118.9, 202.3; Ryan Sinclair)', () => {
  const RYAN = card('Test Surveyor', 'Creature — Human', "Whenever Test Surveyor attacks, exile cards from the top of your library until you exile a nonland card. You may cast that card without paying its mana cost if it's a spell with mana value less than or equal to Test Surveyor's power. Put the exiled cards not cast this way on the bottom of your library in a random order.", '{0}', ['3', '3']);
  const SMALL = card('Test Small Bear', 'Creature — Bear', '', '{3}', ['2', '2']);
  const HUGE = card('Test Huge Bear', 'Creature — Bear', '', '{4}', ['6', '6']);
  const defs = [RYAN, SMALL, HUGE, FOREST];
  const attackWith = (library: string[], yes: boolean): GameState => {
    const s0 = scenario([], { p1: { battlefield: [{ name: 'Test Surveyor', since: -1 }], library }, p2: {}, defs });
    let s = passUntil(s0, (t) => t.pending?.kind === 'declareAttackers', 'declare attackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: idOn(s0, 'p1', 'Test Surveyor'), defender: 'p2' }] });
    return resolveAll(drive(s), { yes: [yes] });
  };
  it('has no manual part', () => expect(full(RYAN)).toBe(true));
  it('a nonland card with mana value at most the power (3) may be cast without paying: the lands before it and nothing else go to the bottom', () => {
    const s = attackWith(['Test Forest', 'Test Small Bear', 'Test Forest'], true);
    expect(bf(s, 'p1')).toEqual(expect.arrayContaining(['Test Small Bear']));
    expect(exiled(s)).toEqual([]);
    expect(lib(s, 'p1')[0]).toBe('Test Forest'); // never exiled: the card after the nonland card stays on top
    expect(names(s, 'library', 'p1').slice(-1)).toEqual(['Test Forest']); // the land exiled before it went to the bottom
  });
  it('declining the cast: the nonland card goes to the bottom with the lands (nothing stays in exile)', () => {
    const s = attackWith(['Test Forest', 'Test Small Bear', 'Test Forest'], false);
    expect(bf(s, 'p1')).toEqual(['Test Surveyor']);
    expect(exiled(s)).toEqual([]);
    expect(names(s, 'library', 'p1').slice(-2).sort()).toEqual(['Test Forest', 'Test Small Bear']);
  });
  it('the negative case: a card with mana value above the power (4 > 3) cannot be cast, it goes to the bottom of the library', () => {
    const s = attackWith(['Test Huge Bear', 'Test Forest'], true);
    expect(bf(s, 'p1')).toEqual(['Test Surveyor']);
    expect(exiled(s)).toEqual([]);
    expect(lib(s, 'p1')[0]).toBe('Test Forest');
    expect(names(s, 'library', 'p1').slice(-1)).toEqual(['Test Huge Bear']);
  });
});
