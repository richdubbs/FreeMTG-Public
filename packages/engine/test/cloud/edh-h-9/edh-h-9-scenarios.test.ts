/**
 * Commander group F, third wave, round edh-h-9: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 *   CR 506.4, 115.1                   "Target nonattacking, nonblocking creature gets +0/+2 until end of turn." (Unlikely Alliance): neither an attacking nor a blocking creature is a legal target.
 *   CR 118.12a, 122.1, 701.21a        "sacrifice ~ unless you remove a +1/+1 counter from it." (Junk Golem): the payment is one counter of the object itself; with none it cannot be paid.
 *   CR 115.7a, 115.7c                 "You may change any targets of target Arcane spell." (Sideswipe): any number of the targets, each to another legal target; unchanged if you don't.
 *   CR 613.1d-f, 613.4b, 611.2a       "Until end of turn, up to two target creatures each have base power and toughness 3/3, gain flying, and become blue Illusions in addition to
 *                                     their other colors and types." (Phantasmal Form): one lasting effect; the color and the creature type are added.
 *   CR 201.2, 406.1, 608.2c           "Exile target nonland card from a graveyard, all other cards from graveyards with the same name as that card, and all permanents with that name."
 *                                     (Moratorium Stone).
 *   CR 118.12a, 701.9a, 401.4         "Target player discards a card unless they put a card from their hand on top of their library. If that player discards a card this way, ~ deals 1
 *                                     damage to each creature and each player." (Tainted Specter).
 *   CR 613.1d, 702.16a, 608.2h, 603.4 "it becomes a 4/4 Giant creature with protection from each of that spell's colors." (Opal Titan): the colors of the spell as the ability resolves.
 *   CR 105.3, 613.1e, 611.2a          "you may have ~ become the color or colors of your choice." (Shyft): one to five colors, for good.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, life, pass, scenario, zoneNames } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

type Pick = (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | undefined;
/** Answer the decisions in front of us (by `pick`, else the least choice) until a player has priority. */
function settle(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && !s.result && guard < 40; guard++) {
    const d = s.pending;
    const mine = pick(d, s);
    if (mine !== undefined) s = answer(s, mine);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: ObjectId[]; min: number }).options.slice(0, (d as unknown as { min: number }).min) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as unknown as { options: { id: string }[] }).options[0]!.id] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else break;
  }
  return s;
}
/** Everyone passes until the stack is empty, answering decisions by `pick`. */
function resolveAll(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = settle(s0, pick);
  for (let guard = 0; s.zones.stack.length > 0 && !s.result && guard < 40; guard++) s = settle(pass(s), pick);
  return s;
}
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, player?: PlayerId): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (!player || s.objects[id]!.controller === player))!;
const has = (s: GameState, name: string, player?: PlayerId): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name && (!player || s.objects[id]!.controller === player));
const activate = (s: GameState, name: string, player: PlayerId = 'p1', n = 0): GameState => { const id = on(s, name, player); return act(s, { type: 'activate', player, source: id, ability: activatedAbilities(s, s.objects[id]!)[n]!.key }); };
const castIt = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);
const exiled = (s: GameState, name: string): number => s.zones.exile.filter((id) => nameOf(s, id) === name).length;

describe('CR 506.4, 115.1: "Target nonattacking, nonblocking creature gets +0/+3 until end of turn." (Unlikely Alliance)', () => {
  const BANNER = card('Test Truce Banner', 'Enchantment', '{0}: Target nonattacking, nonblocking creature gets +0/+3 until end of turn.');
  const RAIDER = card('Test Raider', 'Creature — Soldier', '', ['2', '2']);
  const GUARD = card('Test Gate Guard', 'Creature — Soldier', '', ['1', '4']);
  const IDLER = card('Test Idler', 'Creature — Soldier', '', ['1', '1']);
  const D = [BANNER, RAIDER, GUARD, IDLER];
  it('is full', () => expect(full(BANNER), JSON.stringify(BANNER.automation)).toBe(true));
  it('during combat neither the attacker nor the blocker is a legal target; a creature that does neither is, and it gets +0/+3', () => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Truce Banner', 'Test Raider', 'Test Idler'] }, p2: { battlefield: ['Test Gate Guard', 'Test Idler'] } }));
    s = toDeclareBlockers(declareAttackers(s, [[on(s, 'Test Raider', 'p1')]]));
    s = declareBlockers(s, [[on(s, 'Test Gate Guard', 'p2'), on(s, 'Test Raider', 'p1')]]);
    s = settle(s);
    s = activate(s, 'Test Truce Banner');
    expect(s.pending?.kind).toBe('chooseTargets');
    const legal = (s.pending as unknown as { objects: ObjectId[] }).objects.map((id) => `${nameOf(s, id)}/${s.objects[id]!.controller}`).sort();
    expect(legal).toEqual(['Test Idler/p1', 'Test Idler/p2']);
    const idler = on(s, 'Test Idler', 'p1');
    s = resolveAll(answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: idler }] }));
    expect(pt(s, idler)).toBe('1/4');
  });
  it('negative: outside combat every creature is a legal target', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Truce Banner', 'Test Raider'] }, p2: { battlefield: ['Test Gate Guard'] } });
    s = activate(s, 'Test Truce Banner');
    expect((s.pending as unknown as { objects: ObjectId[] }).objects.length).toBe(2);
  });
});

describe('CR 118.12a, 122.1, 701.21a: "sacrifice ~ unless you remove a +1/+1 counter from it." (Junk Golem)', () => {
  const WALKER = card('Test Scrap Walker', 'Artifact Creature — Golem', 'At the beginning of your upkeep, sacrifice Test Scrap Walker unless you remove a +1/+1 counter from it.', ['1', '1']);
  it('is full', () => expect(full(WALKER), JSON.stringify(WALKER.automation)).toBe(true));
  const upkeep = (n: number, pay: boolean): GameState => {
    const s = advanceTo(scenario([], { defs: [WALKER], p1: { battlefield: [{ name: 'Test Scrap Walker', counters: { '+1/+1': n } }] } }), 3, 'upkeep');
    return resolveAll(s, (d) => (d.kind === 'yesNo' ? { kind: 'yesNo', yes: pay } : undefined));
  };
  it('you remove one counter: it stays, with one counter fewer', () => {
    const s = upkeep(2, true);
    expect(has(s, 'Test Scrap Walker')).toBe(true);
    expect(counters(s, on(s, 'Test Scrap Walker'), '+1/+1')).toBe(1);
  });
  it('negative: you do not remove a counter: it is sacrificed', () => {
    const s = upkeep(2, false);
    expect(has(s, 'Test Scrap Walker')).toBe(false);
  });
  it('negative: no counter on it: the payment cannot be made, it is sacrificed', () => {
    const s = upkeep(0, true);
    expect(has(s, 'Test Scrap Walker')).toBe(false);
  });
});

describe('CR 115.7a, 115.7c: "You may change any targets of target instant spell." (Sideswipe)', () => {
  const DEFLECT = card('Test Deflect', 'Instant', 'You may change any targets of target instant spell.');
  const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 3 damage to target creature.');
  const MINE = card('Test Home Guard', 'Creature — Soldier', '', ['2', '2']);
  const THEIRS = card('Test Far Guard', 'Creature — Soldier', '', ['2', '2']);
  it('is full', () => expect(full(DEFLECT), JSON.stringify(DEFLECT.automation)).toBe(true));
  const run = (change: boolean): GameState => {
    let s = scenario([], { defs: [DEFLECT, ZAP, MINE, THEIRS], p1: { battlefield: ['Test Home Guard'], hand: ['Test Deflect'] }, p2: { battlefield: ['Test Far Guard'], hand: ['Test Zap'] } });
    s = pass(s); // p2 has priority in p1's main phase
    s = settle(castIt(s, 'Test Zap', 'p2'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s, 'Test Home Guard') }] } : undefined));
    s = pass(s); // p1 answers
    const zap = s.zones.stack[s.zones.stack.length - 1]!;
    s = settle(castIt(s, 'Test Deflect'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: zap }] } : undefined));
    return resolveAll(s, (d, g) => {
      if (d.kind === 'yesNo') return { kind: 'yesNo', yes: change };
      if (d.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: change ? [{ kind: 'object', id: on(g, 'Test Far Guard') }] : [{ kind: 'object', id: on(g, 'Test Home Guard') }] };
      return undefined;
    });
  };
  it('you change the target: the damage is dealt to the new target', () => {
    const s = run(true);
    expect(has(s, 'Test Home Guard')).toBe(true);
    expect(has(s, 'Test Far Guard')).toBe(false);
  });
  it('negative: you change nothing: the first target is dealt the damage', () => {
    const s = run(false);
    expect(has(s, 'Test Home Guard')).toBe(false);
    expect(has(s, 'Test Far Guard')).toBe(true);
  });
});

describe('CR 613.1d-f, 613.4b, 611.2a: "Until end of turn, up to two target creatures each have base power and toughness 2/2, gain reach, and become green Spiders in addition to their other colors and types." (Phantasmal Form)', () => {
  const VEIL = card('Test Mirage Veil', 'Instant', 'Until end of turn, up to two target creatures each have base power and toughness 2/2, gain reach, and become green Spiders in addition to their other colors and types.\nDraw a card.');
  const OGRE = colored('Test Red Ogre', 'Creature — Ogre', '', ['R'], ['5', '4']);
  const ELF = colored('Test White Elf', 'Creature — Elf', '', ['W'], ['1', '1']);
  it('is full', () => expect(full(VEIL), JSON.stringify(VEIL.automation)).toBe(true));
  const start = (): GameState => scenario([], { defs: [VEIL, OGRE, ELF], p1: { battlefield: ['Test Red Ogre'], hand: ['Test Mirage Veil'] }, p2: { battlefield: ['Test White Elf'] } });
  it('two targets: each is 2/2, has reach, keeps its color and type and is also green and a Spider; you draw a card; the effect ends with the turn', () => {
    const s0 = start();
    const [ogre, elf] = [on(s0, 'Test Red Ogre'), on(s0, 'Test White Elf')];
    const hand = s0.zones.hand['p1']!.length;
    const s = resolveAll(settle(castIt(s0, 'Test Mirage Veil'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: ogre }, { kind: 'object', id: elf }] } : undefined)));
    for (const id of [ogre, elf]) {
      const c = getChars(s, id)!;
      expect(pt(s, id)).toBe('2/2');
      expect(c.keywords.some((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword) === 'reach'), JSON.stringify(c.keywords)).toBe(true);
      expect(c.subtypes).toContain('Spider');
      expect(c.colors).toContain('G');
    }
    expect(getChars(s, ogre)!.colors).toContain('R');
    expect(getChars(s, ogre)!.subtypes).toContain('Ogre');
    expect(getChars(s, elf)!.colors).toContain('W');
    expect(s.zones.hand['p1']!.length).toBe(hand); // the spell left the hand, one card drawn
    const later = advanceTo(s, 2, 'upkeep');
    expect(pt(later, ogre)).toBe('5/4');
    expect(getChars(later, ogre)!.colors).toEqual(['R']);
    expect(getChars(later, ogre)!.subtypes).toEqual(['Ogre']);
  });
  it('negative: no target chosen ("up to two"): nothing changes and you still draw a card', () => {
    const s0 = start();
    const hand = s0.zones.hand['p1']!.length;
    const s = resolveAll(settle(castIt(s0, 'Test Mirage Veil'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [] } : undefined)));
    expect(pt(s, on(s, 'Test Red Ogre'))).toBe('5/4');
    expect(s.zones.hand['p1']!.length).toBe(hand);
  });
});

describe('CR 201.2, 406.1, 608.2c: "Exile target creature card from a graveyard, all other cards from graveyards with the same name as that card, and all permanents with that name." (Moratorium Stone)', () => {
  const ERASER = card('Test Name Eraser', 'Artifact', '{T}, Sacrifice Test Name Eraser: Exile target creature card from a graveyard, all other cards from graveyards with the same name as that card, and all permanents with that name.');
  const TWIN = card('Test Twin', 'Creature — Shade', '', ['1', '1']);
  const OTHER = card('Test Loner', 'Creature — Shade', '', ['1', '1']);
  it('is full', () => expect(full(ERASER), JSON.stringify(ERASER.automation)).toBe(true));
  it('the target card, every other card of that name in any graveyard and every permanent of that name are exiled; cards and permanents with another name stay', () => {
    const s0 = scenario([], { defs: [ERASER, TWIN, OTHER], p1: { battlefield: ['Test Name Eraser', 'Test Twin', 'Test Loner'], graveyard: ['Test Twin', 'Test Loner'] }, p2: { battlefield: ['Test Twin'], graveyard: ['Test Twin', 'Test Twin'] } });
    const target = find(s0, 'Test Twin', 'graveyard', 'p2');
    const s = resolveAll(settle(activate(s0, 'Test Name Eraser'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } : undefined)));
    expect(exiled(s, 'Test Twin')).toBe(5);
    expect(has(s, 'Test Twin')).toBe(false);
    expect(has(s, 'Test Loner')).toBe(true);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Loner');
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual([]);
    expect(exiled(s, 'Test Loner')).toBe(0);
    expect(exiled(s, 'Test Name Eraser')).toBe(0); // the sacrificed source has another name
  });
  it('negative: no permanent or other card shares the name: only the target card is exiled', () => {
    const s0 = scenario([], { defs: [ERASER, TWIN, OTHER], p1: { battlefield: ['Test Name Eraser', 'Test Loner'] }, p2: { graveyard: ['Test Twin', 'Test Loner'] } });
    const target = find(s0, 'Test Twin', 'graveyard', 'p2');
    const s = resolveAll(settle(activate(s0, 'Test Name Eraser'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } : undefined)));
    expect(exiled(s, 'Test Twin')).toBe(1);
    expect(has(s, 'Test Loner')).toBe(true);
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual(['Test Loner']);
  });
});

describe('CR 118.12a, 701.9a, 401.4, 608.2c: "Target player discards a card unless they put a card from their hand on top of their library. If that player discards a card this way, ~ deals 2 damage to each creature and each player." (Tainted Specter)', () => {
  const LEECH = card('Test Mind Leech', 'Creature — Specter', '{T}: Target player discards a card unless they put a card from their hand on top of their library. If that player discards a card this way, Test Mind Leech deals 2 damage to each creature and each player.', ['1', '4']);
  const FRAIL = card('Test Frail Guard', 'Creature — Soldier', '', ['1', '1']);
  const NOTE = card('Test Note', 'Sorcery', 'Draw a card.');
  it('is full', () => expect(full(LEECH), JSON.stringify(LEECH.automation)).toBe(true));
  const run = (hand: string[], pay: boolean): GameState => {
    const s0 = scenario([], { defs: [LEECH, FRAIL, NOTE], p1: { battlefield: ['Test Mind Leech'] }, p2: { battlefield: ['Test Frail Guard'], hand } });
    return resolveAll(settle(activate(s0, 'Test Mind Leech'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } : undefined)), (d) => {
      return d.kind === 'yesNo' ? { kind: 'yesNo', yes: pay } : undefined;
    });
  };
  it('the player puts a card from their hand on top of their library: nothing is discarded and no damage is dealt', () => {
    const s = run(['Test Note'], true);
    expect(zoneNames(s, 'hand', 'p2')).toEqual([]);
    expect(zoneNames(s, 'graveyard', 'p2')).toEqual([]);
    expect(nameOf(s, s.zones.library['p2']![0]!)).toBe('Test Note'); // the top card
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(20);
    expect(has(s, 'Test Frail Guard')).toBe(true);
  });
  it('the player does not: they discard a card, and 2 damage is dealt to each creature and each player', () => {
    const s = run(['Test Note'], false);
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Note');
    expect(life(s, 'p1')).toBe(18);
    expect(life(s, 'p2')).toBe(18);
    expect(has(s, 'Test Frail Guard')).toBe(false);
    expect(has(s, 'Test Mind Leech')).toBe(true); // 2 damage on a 1/4
  });
  it('negative: an empty hand: nothing can be put on top and nothing is discarded, so no damage is dealt (CR 608.2c "if that player discards a card this way")', () => {
    const s = run([], false);
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(20);
    expect(has(s, 'Test Frail Guard')).toBe(true);
  });
});

describe('CR 613.1d, 702.16a, 608.2h, 603.4: "it becomes a 3/3 Golem creature with protection from each of that spell\'s colors." (Opal Titan)', () => {
  const SENTINEL = card('Test Opal Sentinel', 'Enchantment', "When an opponent casts a creature spell, if Test Opal Sentinel is an enchantment, it becomes a 3/3 Golem creature with protection from each of that spell's colors.");
  const IMP = colored('Test Ember Imp', 'Creature — Imp', '', ['R', 'B'], ['1', '1']);
  const NEWT = colored('Test Tide Newt', 'Creature — Salamander', '', ['U'], ['1', '1']);
  const REDZAP = colored('Test Red Zap', 'Instant', 'Test Red Zap deals 1 damage to target creature.', ['R']);
  const BLUEZAP = colored('Test Blue Zap', 'Instant', 'Test Blue Zap deals 1 damage to target creature.', ['U']);
  const D = [SENTINEL, IMP, NEWT, REDZAP, BLUEZAP];
  it('is full', () => expect(full(SENTINEL), JSON.stringify(SENTINEL.automation)).toBe(true));
  const afterImp = (): GameState => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Opal Sentinel'], hand: ['Test Ember Imp'] }, p2: { hand: ['Test Ember Imp', 'Test Tide Newt', 'Test Red Zap', 'Test Blue Zap'] } });
    s = advanceTo(s, 2, 'main1');
    return resolveAll(settle(castIt(s, 'Test Ember Imp', 'p2')));
  };
  it('an opponent casts a red and black creature spell: it is a 3/3 Golem creature, no longer an enchantment, with protection from red and from black', () => {
    const s = afterImp();
    const id = on(s, 'Test Opal Sentinel');
    const c = getChars(s, id)!;
    expect(c.types).toEqual(['Creature']);
    expect(c.subtypes).toEqual(['Golem']);
    expect(pt(s, id)).toBe('3/3');
    const red = castIt(s, 'Test Red Zap', 'p2');
    expect((red.pending as unknown as { objects: ObjectId[] }).objects).not.toContain(id); // protection from red: it can't be the target of a red spell
    const blue = castIt(s, 'Test Blue Zap', 'p2');
    expect((blue.pending as unknown as { objects: ObjectId[] }).objects).toContain(id);
  });
  it('negative: a second creature spell of another color: the ability does not trigger again (no longer an enchantment), the protection stays from the first spell\'s colors', () => {
    let s = afterImp();
    const id = on(s, 'Test Opal Sentinel');
    s = resolveAll(settle(castIt(s, 'Test Tide Newt', 'p2')));
    const blue = castIt(s, 'Test Blue Zap', 'p2');
    expect((blue.pending as unknown as { objects: ObjectId[] }).objects).toContain(id);
    const red = castIt(s, 'Test Red Zap', 'p2');
    expect((red.pending as unknown as { objects: ObjectId[] }).objects).not.toContain(id);
  });
  it('negative: its controller casts a creature spell: nothing happens', () => {
    let s = scenario([], { defs: D, p1: { battlefield: ['Test Opal Sentinel'], hand: ['Test Ember Imp'] } });
    s = resolveAll(settle(castIt(s, 'Test Ember Imp')));
    expect(getChars(s, on(s, 'Test Opal Sentinel'))!.types).toEqual(['Enchantment']);
  });
});

describe('CR 105.3, 613.1e, 611.2a: "you may have ~ become the color or colors of your choice." (Shyft)', () => {
  const SHIFTER = colored('Test Hue Shifter', 'Creature — Shapeshifter', 'At the beginning of your upkeep, you may have Test Hue Shifter become the color or colors of your choice.', ['U'], ['4', '2']);
  it('is full', () => expect(full(SHIFTER), JSON.stringify(SHIFTER.automation)).toBe(true));
  const upkeep = (yes: boolean): GameState => {
    const s = advanceTo(scenario([], { defs: [SHIFTER], p1: { battlefield: ['Test Hue Shifter'] } }), 3, 'upkeep');
    return resolveAll(s, (d) => {
      if (d.kind === 'yesNo') return { kind: 'yesNo', yes };
      if (d.kind === 'chooseOption') return { kind: 'chooseOption', ids: (d as unknown as { options: { id: string }[] }).options.filter((o) => /^(R|G|red|green)$/i.test(o.id)).map((o) => o.id) };
      return undefined;
    });
  };
  it('you choose red and green: it is red and green and no longer blue, and stays so on later turns', () => {
    const s = upkeep(true);
    const id = on(s, 'Test Hue Shifter');
    expect([...getChars(s, id)!.colors].sort()).toEqual(['G', 'R']);
    const later = advanceTo(s, 4, 'main1');
    expect([...getChars(later, id)!.colors].sort()).toEqual(['G', 'R']);
  });
  it('negative: you decline: it keeps its color', () => {
    const s = upkeep(false);
    expect(getChars(s, on(s, 'Test Hue Shifter'))!.colors).toEqual(['U']);
  });
});
