/**
 * Commander group E, round edh-e-101 (the 2026-11-08 list, part 2/4): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by
 * the game's default compiler. Alice (p1) is the active player of turn 1. Each test is named after the rule it checks, with its negative case. CR cites from memory (listed as unverified
 * in the record unless the record says it checked them).
 *
 *   CR 701.26a, 603.12, 608.2c-d     "Tap any number of untapped artifacts you control. When you do, ~ deals that much damage to target creature or planeswalker." (Yotia Declares War)
 *   CR 701.20a-b, 401.4, 702.62a     "Reveal cards ... until you reveal a nonland card with mana value 3 or greater. Exile that card with three time counters ... Put the rest of the revealed cards on the bottom of your library in a random order." (Sibylline Soothsayer)
 *   CR 701.20a-b, 707.2, 401.4       "Target opponent reveals cards ... until they reveal a creature card. ~ becomes a copy of that card until end of turn. Then that player puts all cards revealed this way on the bottom of their library in a random order." (Nascent Metamorph)
 *   CR 611.2a, 613.4c, 613.1f        "Attacking creatures with flying get -2/-2 and lose flying until end of turn." (Wind Shear)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, card, cast, full, legal, passBoth, resolveAll, scenario, obj, lifeOf } from '../r3-cost/support';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => getChars(s, id).name;
const names = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: PlayerId): string[] => s.zones[zone][p]!.map((id) => nameOf(s, id));
const lib = (s: GameState, p: PlayerId): string[] => names(s, 'library', p).filter((n) => n.startsWith('Test '));
const bf = (s: GameState, p: PlayerId, name?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && (name === undefined || nameOf(s, id) === name));
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => nameOf(s, id));

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const BIG = card('Test Big Bear', 'Creature — Bear', '', '{5}', ['5', '5']);
const RELIC = card('Test Relic', 'Artifact', '');
const FLIER = card('Test Flier', 'Creature — Bird', 'Flying', '{0}', ['3', '3']);

describe('"Tap any number of untapped artifacts you control. When you do, ~ deals that much damage to target creature or planeswalker." (CR 701.26a, 603.12, 608.2c-d)', () => {
  const SPELL = card('Test Salvo', 'Sorcery', 'Tap any number of untapped artifacts you control. When you do, ~ deals that much damage to target creature or planeswalker.');
  const defs = [SPELL, BEAR, BIG, RELIC];
  const start = () => scenario([], { p1: { hand: ['Test Salvo'], battlefield: ['Test Relic', 'Test Relic', { name: 'Test Relic', tapped: true }] }, p2: { battlefield: ['Test Bear', 'Test Big Bear'] }, defs });
  const untapped = (s: GameState): ObjectId[] => bf(s, 'p1').filter((id) => !s.objects[id]!.tapped);
  const dmg = (s: GameState, id: ObjectId): number => (s.objects[id] as unknown as { damage?: number }).damage ?? 0;
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('taps exactly the chosen untapped artifacts and deals damage equal to the number tapped to the target (two kill the 2/2)', () => {
    const s0 = start();
    let s = passBoth(cast(s0, 'Test Salvo'));
    expect((s.pending as { options: ObjectId[] }).options).toHaveLength(2); // the tapped artifact is not offered
    s = answer(s, { kind: 'chooseObjects', ids: untapped(s0) });
    const bear = bf(s, 'p2', 'Test Bear')[0]!;
    s = answer(s, { kind: 'chooseTargets', targets: [obj(bear)] });
    s = resolveAll(s);
    expect(bf(s, 'p1').filter((id) => s.objects[id]!.tapped)).toHaveLength(3);
    expect(bf(s, 'p2', 'Test Bear')).toHaveLength(0);
  });
  it('one tapped artifact deals one damage (the 5/5 survives with 1 damage)', () => {
    const s0 = start();
    let s = passBoth(cast(s0, 'Test Salvo'));
    s = answer(s, { kind: 'chooseObjects', ids: [untapped(s0)[0]!] });
    const big = bf(s, 'p2', 'Test Big Bear')[0]!;
    s = answer(s, { kind: 'chooseTargets', targets: [obj(big)] });
    s = resolveAll(s);
    expect(bf(s, 'p1').filter((id) => s.objects[id]!.tapped)).toHaveLength(2);
    expect(dmg(s, big)).toBe(1);
  });
  it('Scryfall ruling 2022-09-09: choosing none taps none, but the reflexive ability still triggers (a target is still chosen) and deals no damage', () => {
    const s0 = start();
    let s = passBoth(cast(s0, 'Test Salvo'));
    s = answer(s, { kind: 'chooseObjects', ids: [] });
    expect(s.pending?.kind).toBe('chooseTargets');
    const big = bf(s, 'p2', 'Test Big Bear')[0]!;
    s = answer(s, { kind: 'chooseTargets', targets: [obj(big)] });
    s = resolveAll(s);
    expect(bf(s, 'p1').filter((id) => s.objects[id]!.tapped)).toHaveLength(1); // only the artifact that began tapped
    expect(bf(s, 'p2', 'Test Bear')).toHaveLength(1);
    expect(dmg(s, big)).toBe(0);
  });
});

describe('"Reveal cards from the top of your library until you reveal a nonland card with mana value 3 or greater. Exile that card with three time counters on it. If it doesn\'t have suspend, it gains suspend. Put the rest of the revealed cards on the bottom of your library in a random order." (CR 701.20a-b, 702.62a, 401.4)', () => {
  const SPELL = card('Test Soothe', 'Sorcery', 'Reveal cards from the top of your library until you reveal a nonland card with mana value 3 or greater. Exile that card with three time counters on it. If it doesn\'t have suspend, it gains suspend. Put the rest of the revealed cards on the bottom of your library in a random order.');
  const FOREST = card('Test Forest', 'Land', '');
  const defs = [SPELL, BEAR, BIG, FOREST];
  const start = (library: string[]) => scenario([], { p1: { hand: ['Test Soothe'], library }, p2: {}, defs });
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('exiles the first nonland card of mana value 3 or more with three time counters; the lands and the cheap creature revealed before it go to the bottom of the library; the card after it stays on top', () => {
    const s0 = start(['Test Forest', 'Test Bear', 'Test Big Bear', 'Test Bear']);
    let s = cast(s0, 'Test Soothe');
    s = resolveAll(s);
    expect(exiled(s)).toEqual(['Test Big Bear']);
    const id = s.zones.exile[0]!;
    expect(s.objects[id]!.counters['time']).toBe(3);
    const ls = lib(s, 'p1');
    expect(ls[0]).toBe('Test Bear'); // the card after the hit is now on top
    expect(ls.slice().sort()).toEqual(['Test Bear', 'Test Bear', 'Test Forest']);
    expect(names(s, 'library', 'p1').slice(-2).sort()).toEqual(['Test Bear', 'Test Forest']); // the revealed cards are the bottom two
  });
  it('the negative case: a library without such a card exiles nothing', () => {
    const s0 = start(['Test Forest', 'Test Bear']);
    const s = resolveAll(cast(s0, 'Test Soothe'));
    expect(exiled(s)).toEqual([]);
  });
});

describe('"Target opponent reveals cards from the top of their library until they reveal a creature card. ~ becomes a copy of that card until end of turn. Then that player puts all cards revealed this way on the bottom of their library in a random order." (CR 701.20a-b, 707.2, 401.4)', () => {
  const SHIFT = card('Test Shifter', 'Creature — Shapeshifter', '{0}: Target opponent reveals cards from the top of their library until they reveal a creature card. This creature becomes a copy of that card until end of turn. Then that player puts all cards revealed this way on the bottom of their library in a random order.', '{0}', ['1', '1']);
  const FOREST = card('Test Forest', 'Land', '');
  const defs = [SHIFT, BEAR, BIG, FOREST];
  it('has no manual part', () => expect(full(SHIFT)).toBe(true));
  it("becomes a copy of the first creature card of the opponent's library; every revealed card (the creature included) goes to the bottom of THEIR library; our library is untouched", () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Shifter'], library: ['Test Forest'] }, p2: { library: ['Test Forest', 'Test Big Bear', 'Test Bear'] }, defs });
    const sid = bf(s0, 'p1', 'Test Shifter')[0]!;
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === sid)!;
    let s = act(s0, a.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = resolveAll(s);
    expect(nameOf(s, sid)).toBe('Test Big Bear');
    expect(lib(s, 'p2')[0]).toBe('Test Bear'); // the card after the hit is on top
    expect(names(s, 'library', 'p2').slice(-2).sort()).toEqual(['Test Big Bear', 'Test Forest']);
    expect(lib(s, 'p1')).toEqual(['Test Forest']);
  });
  it('the negative case: an opponent library without a creature card is revealed whole; nothing is copied', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Shifter'] }, p2: { library: ['Test Forest'] }, defs });
    const sid = bf(s0, 'p1', 'Test Shifter')[0]!;
    const a = legal(s0, 'p1', 'activate').find((x) => x.object === sid)!;
    let s = act(s0, a.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = resolveAll(s);
    expect(nameOf(s, sid)).toBe('Test Shifter');
  });
});

describe('"Attacking creatures with flying get -2/-2 and lose flying until end of turn." (CR 611.2a, 613.4c, 613.1f; Wind Shear)', () => {
  const SPELL = card('Test Gale', 'Instant', 'Attacking creatures with flying get -2/-2 and lose flying until end of turn.');
  const defs = [SPELL, BEAR, FLIER];
  it('has no manual part', () => expect(full(SPELL)).toBe(true));
  it('an attacking flier gets -2/-2 and loses flying; an attacking non-flier and a non-attacking flier are untouched', () => {
    let s = scenario([], { p1: { hand: ['Test Gale'], battlefield: ['Test Flier', 'Test Bear'] }, p2: { battlefield: ['Test Flier'] }, defs });
    const mineFlier = bf(s, 'p1', 'Test Flier')[0]!;
    const mineBear = bf(s, 'p1', 'Test Bear')[0]!;
    const theirFlier = bf(s, 'p2', 'Test Flier')[0]!;
    s = declareAttackers(toDeclareAttackers(s), [[mineFlier], [mineBear]]);
    s = resolveAll(cast(s, 'Test Gale'));
    expect(getChars(s, mineFlier).power).toBe('1');
    expect(getChars(s, mineFlier).toughness).toBe('1');
    expect(JSON.stringify(getChars(s, mineFlier).keywords)).not.toContain('flying');
    expect(getChars(s, mineBear).power).toBe('2');
    expect(getChars(s, theirFlier).power).toBe('3');
    expect(JSON.stringify(getChars(s, theirFlier).keywords)).toContain('flying');
  });
});

