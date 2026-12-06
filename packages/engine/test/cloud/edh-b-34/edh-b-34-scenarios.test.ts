/**
 * edh-b-34 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 702.110a-b, 603.10a, 608.2h    "When ~ exploits a creature, return to their owners' hands all creatures your opponents control with toughness less than the exploited
 *                                     creature's toughness." (Profaner of the Dead; rulings 2015-02-25: the toughness as it last existed; exploiting itself triggers)
 *   CR 201.2, 109.2, 610.3, 115.3     "... exile target nonland permanent an opponent controls and all other nonland permanents your opponents control with the same name as
 *                                     that permanent until ~ leaves the battlefield." (Banishment)
 *   CR 201.2, 205.4a, 603.2, 701.19c  "When ~ enters, destroy each permanent with the same name as another permanent, except for basic lands. They can't be regenerated." and
 *                                     "Whenever a permanent other than a basic land enters, destroy all other permanents with that name. They can't be regenerated." (Eye of Singularity)
 *   CR 120.1, 120.3, 303.4, 608.2h    "Each enchantment deals 2 damage to its controller, then each Aura attached to a creature deals 2 damage to the creature it's attached to."
 *                                     (Aura Barbs)
 *   CR 205.4a, 106.7, 605.1a          "Destroy target land that is snow or could produce {C}." (Break the Ice; rulings 2021-06-18: snow is the supertype; what the land's abilities
 *                                     could produce counts even if they can't be activated now, a tapped land with "{T}: Add {C}" is a legal target)
 *   CR 702.16a, 205.2a, 607.2a        "~ has protection from each of the exiled card's card types." (Mirror Golem; no ruling)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { act, advanceTo, answer, find, findAll, legal, pass } from '../../m3/scenario';
import { lifeOf, mpScenario } from '../../m12/rules/helpers';
import { charsOfObject } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string]; colors?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

type Target = { kind: 'object'; id: ObjectId } | { kind: 'player'; id: PlayerId };
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; numbers?: number[]; yes?: boolean[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: script.yes?.shift() ?? false });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: script.numbers?.shift() ?? p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p)}`);
  }
  return s;
}
/** Everyone passes until the stack is empty. */
function settle(s0: GameState, script: Script = {}): GameState {
  let s = drive(s0, script);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 120; guard++) s = drive(pass(s), script);
  return s;
}
/** `player` casts `name` as soon as they have priority (the players before them pass, CR 117.3d), and everything resolves. */
function cast(s0: GameState, name: string, script: Script = {}, player: PlayerId = 'p1'): GameState {
  let s = s0;
  for (let g = 0; g < 4 && s.pending?.kind === 'priority' && s.pending.player !== player; g++) s = pass(s);
  return settle(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), script);
}
const mine = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const toPlayer = (id: PlayerId): Target[] => [{ kind: 'player', id }];

// ---- Profaner of the Dead ---------------------------------------------------------------------------------------------------------------------------------------

const PROFANER = card('Test Profaner', 'Creature — Naga Wizard', "Exploit\nWhen ~ exploits a creature, return to their owners' hands all creatures your opponents control with toughness less than the exploited creature's toughness.", { pt: ['3', '3'] });
const OX = card('Test Ox', 'Creature — Ox', '', { pt: ['1', '4'] });
const RAT = card('Test Rat', 'Creature — Rat', '', { pt: ['1', '1'] });
const HOUND = card('Test Hound', 'Creature — Dog', '', { pt: ['2', '3'] });
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', { pt: ['0', '4'] });

describe('CR 702.110a-b, 603.10a (Profaner of the Dead): "... all creatures your opponents control with toughness less than the exploited creature\'s toughness"', () => {
  const defs = [PROFANER, OX, RAT, HOUND, WALL];
  const board = { p2: { battlefield: ['Test Rat', 'Test Hound', 'Test Wall'] }, p3: { battlefield: ['Test Hound'] } };
  const pick = (name: string) => (o: ObjectId[], s: GameState): ObjectId[] => o.filter((id) => s.objects[id]!.defId === name).slice(0, 1);
  it('is automated', () => expect(full(PROFANER)).toBe(true));
  it('the toughness is the sacrificed creature\'s as it last existed: a 1/4 exploited returns every opposing creature with toughness 3 or less, of every opponent; toughness 4 stays, and so do your own', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Profaner'], battlefield: ['Test Ox', 'Test Rat'] }, ...board } });
    const s = cast(s0, 'Test Profaner', { yes: [true], objects: [pick('Test Ox')] });
    expect(findAll(s, 'Test Ox', 'graveyard')).toHaveLength(1);
    expect(mine(s, 'Test Rat', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Hound', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Hound', 'p3')).toHaveLength(0);
    expect(mine(s, 'Test Wall', 'p2')).toHaveLength(1);
    expect(mine(s, 'Test Rat', 'p1')).toHaveLength(1);
    expect(mine(s, 'Test Profaner', 'p1')).toHaveLength(1);
    expect(findAll(s, 'Test Hound', 'hand')).toHaveLength(2);
  });
  it('exploiting itself counts its own toughness 3: toughness 1 and 2 return, toughness 3 does not (less than, not equal)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Profaner'], battlefield: [] }, ...board } });
    const s = cast(s0, 'Test Profaner', { yes: [true], objects: [pick('Test Profaner')] });
    expect(findAll(s, 'Test Profaner', 'graveyard')).toHaveLength(1);
    expect(mine(s, 'Test Rat', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Hound', 'p2')).toHaveLength(1);
    expect(mine(s, 'Test Hound', 'p3')).toHaveLength(1);
  });
  it('declining to exploit returns nothing (the negative case)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Profaner'], battlefield: ['Test Ox'] }, ...board } });
    const s = cast(s0, 'Test Profaner', { yes: [false] });
    expect(mine(s, 'Test Rat', 'p2')).toHaveLength(1);
    expect(mine(s, 'Test Ox', 'p1')).toHaveLength(1);
  });
});

// ---- Mirror Golem -----------------------------------------------------------------------------------------------------------------------------------------------

const MIRROR = card('Test Mirror', 'Artifact Creature — Golem', "When ~ enters, you may exile target card from a graveyard.\n~ has protection from each of the exiled card's card types.", { pt: ['3', '4'] });
const BOLT = card('Test Bolt', 'Instant', '~ deals 3 damage to target creature.');
const FLAME = card('Test Flame', 'Sorcery', '~ deals 3 damage to target creature.');
const GEARHULK = card('Test Gearhulk', 'Artifact Creature — Construct', '', { pt: ['2', '2'] });

describe('CR 702.16a, 205.2a, 607.2a (Mirror Golem): "protection from each of the exiled card\'s card types"', () => {
  const defs = [MIRROR, BOLT, FLAME, GEARHULK];
  const protections = (s: GameState): string[] => charsOfObject(s, s.objects[find(s, 'Test Mirror', 'battlefield')]!).keywords.filter((k) => k.keyword === 'protection').map((k) => String(k.quality));
  const yard = (s: GameState, name: string): Target[] => [{ kind: 'object', id: find(s, name, 'graveyard') }];
  it('is automated', () => expect(full(MIRROR)).toBe(true));
  it('an instant card exiled gives protection from instants only: an instant can\'t target it, a sorcery can', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Mirror', 'Test Bolt', 'Test Flame'] }, p2: { graveyard: ['Test Bolt'] } } });
    const s = cast(s0, 'Test Mirror', { targets: [yard(s0, 'Test Bolt')], yes: [true] });
    expect(findAll(s, 'Test Bolt', 'exile')).toHaveLength(1);
    expect(protections(s)).toEqual(['type:Instant']);
    const golem = find(s, 'Test Mirror', 'battlefield');
    const castable = (name: string): boolean => legal(s, 'p1', 'cast').some((a) => s.objects[(a.action as { card: ObjectId }).card]!.defId === name);
    expect(castable('Test Bolt')).toBe(false); // its only possible target has protection from instants
    expect(castable('Test Flame')).toBe(true);
    const after = cast(s, 'Test Flame', { targets: [[{ kind: 'object', id: golem }]] });
    expect(after.objects[golem]!.damage).toBe(3);
  });
  it('a card with two card types gives both protections (an artifact creature card: from artifacts and from creatures)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Mirror'] }, p3: { graveyard: ['Test Gearhulk'] } } });
    const s = cast(s0, 'Test Mirror', { targets: [yard(s0, 'Test Gearhulk')], yes: [true] });
    expect(protections(s)).toEqual(['type:Artifact', 'type:Creature']);
  });
  it('declining to exile, or having no card to exile, gives no protection (the negative cases)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Mirror'] }, p2: { graveyard: ['Test Bolt'] } } });
    const s = cast(s0, 'Test Mirror', { targets: [yard(s0, 'Test Bolt')], yes: [false] });
    expect(findAll(s, 'Test Bolt', 'graveyard')).toHaveLength(1);
    expect(protections(s)).toEqual([]);
    const t0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Mirror'] } } });
    expect(protections(cast(t0, 'Test Mirror'))).toEqual([]);
  });
  it('a second Golem reads only the card its own ability exiled', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Mirror'], battlefield: [] }, p2: { hand: ['Test Mirror'], graveyard: ['Test Bolt', 'Test Flame'] } } });
    const s = cast(s0, 'Test Mirror', { targets: [yard(s0, 'Test Bolt')], yes: [true] });
    const first = find(s, 'Test Mirror', 'battlefield');
    const s2 = advanceTo(s, 2, 'main1');
    const s3 = cast(s2, 'Test Mirror', { targets: [yard(s2, 'Test Flame')], yes: [true] }, 'p2');
    const prot = (id: ObjectId): string[] => charsOfObject(s3, s3.objects[id]!).keywords.filter((k) => k.keyword === 'protection').map((k) => String(k.quality));
    const second = findAll(s3, 'Test Mirror', 'battlefield').find((id) => id !== first)!;
    expect(prot(first)).toEqual(['type:Instant']);
    expect(prot(second)).toEqual(['type:Sorcery']);
  });
});

// ---- Banishment -------------------------------------------------------------------------------------------------------------------------------------------------

const BANISH = card('Test Banishment', 'Enchantment', 'Flash\nWhen ~ enters, exile target nonland permanent an opponent controls and all other nonland permanents your opponents control with the same name as that permanent until ~ leaves the battlefield.');
const UNMAKE = card('Test Unmake', 'Instant', 'Destroy target enchantment.');

describe('CR 201.2, 610.3 (Banishment): the target and every other nonland permanent your opponents control with its name, until it leaves', () => {
  const defs = [BANISH, UNMAKE, RAT, HOUND];
  const zones = { p1: { hand: ['Test Banishment', 'Test Unmake'], battlefield: ['Test Rat'] }, p2: { battlefield: ['Test Rat', 'Test Rat', 'Test Hound'] }, p3: { battlefield: ['Test Rat'] } };
  it('is automated', () => expect(full(BANISH)).toBe(true));
  it('every opponent\'s permanents with the target\'s name are exiled, yours and other names are not; they all return when it leaves the battlefield', () => {
    const s0 = mpScenario({ players: 4, defs, zones });
    const target = mine(s0, 'Test Rat', 'p2')[0]!;
    let s = cast(s0, 'Test Banishment', { targets: [[{ kind: 'object', id: target }]] });
    expect(mine(s, 'Test Rat', 'p2')).toHaveLength(0);
    expect(mine(s, 'Test Rat', 'p3')).toHaveLength(0);
    expect(mine(s, 'Test Rat', 'p1')).toHaveLength(1);
    expect(mine(s, 'Test Hound', 'p2')).toHaveLength(1);
    expect(findAll(s, 'Test Rat', 'exile')).toHaveLength(3);
    s = cast(s, 'Test Unmake', { targets: [[{ kind: 'object', id: find(s, 'Test Banishment', 'battlefield') }]] });
    expect(findAll(s, 'Test Rat', 'exile')).toHaveLength(0);
    expect(mine(s, 'Test Rat', 'p2')).toHaveLength(2);
    expect(mine(s, 'Test Rat', 'p3')).toHaveLength(1);
  });
  it('your own permanent is no legal target (the negative case): only an opponent\'s nonland permanent', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Banishment'], battlefield: ['Test Rat'] } } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Banishment', 'hand') });
    const done = settle(s);
    expect(mine(done, 'Test Rat', 'p1')).toHaveLength(1); // no target: the trigger does nothing
    expect(mine(done, 'Test Banishment', 'p1')).toHaveLength(1);
  });
});

// ---- Eye of Singularity -----------------------------------------------------------------------------------------------------------------------------------------

const EYE = card('Test Eye', 'World Enchantment', "When ~ enters, destroy each permanent with the same name as another permanent, except for basic lands. They can't be regenerated.\nWhenever a permanent other than a basic land enters, destroy all other permanents with that name. They can't be regenerated.");
const TOWER = card('Test Tower', 'Land', '');
const GROVE = card('Test Grove', 'Basic Land — Forest', '');

describe('CR 201.2, 205.4a (Eye of Singularity): one permanent of each name, basic lands apart', () => {
  const defs = [EYE, TOWER, GROVE, RAT, HOUND];
  it('is automated', () => expect(full(EYE)).toBe(true));
  it('as it enters, every permanent that shares its name with another is destroyed, whoever controls them; a lone name and basic lands stay', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Eye'], battlefield: ['Test Rat', 'Test Hound', 'Test Tower', 'Test Grove', 'Test Grove'] }, p2: { battlefield: ['Test Rat', 'Test Rat', 'Test Tower'] }, p3: { battlefield: ['Test Grove'] } } });
    const s = cast(s0, 'Test Eye');
    expect(findAll(s, 'Test Rat', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Tower', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Hound', 'battlefield')).toHaveLength(1);
    expect(findAll(s, 'Test Grove', 'battlefield')).toHaveLength(3);
    expect(findAll(s, 'Test Eye', 'battlefield')).toHaveLength(1);
  });
  it('later, a permanent entering destroys the OTHER permanents with its name and stays itself; another name is untouched', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rat'], battlefield: ['Test Eye', 'Test Hound'] }, p2: { battlefield: ['Test Rat'] }, p3: { battlefield: ['Test Hound'] } } });
    const before = find(s0, 'Test Rat', 'battlefield');
    const s = cast(s0, 'Test Rat');
    const rats = findAll(s, 'Test Rat', 'battlefield');
    expect(rats).toHaveLength(1);
    expect(rats[0]).not.toBe(before);
    expect(s.objects[rats[0]!]!.controller).toBe('p1');
    expect(findAll(s, 'Test Hound', 'battlefield')).toHaveLength(2); // both were there before the Eye's second ability could see one enter
  });
  it('a basic land entering destroys nothing, a nonbasic land entering destroys its namesakes (the negative case and its pair)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Grove', 'Test Tower'], battlefield: ['Test Eye'] }, p2: { battlefield: ['Test Grove', 'Test Tower'] } } });
    let s = settle(act(s0, { type: 'playLand', player: 'p1', card: find(s0, 'Test Grove', 'hand') }));
    expect(findAll(s, 'Test Grove', 'battlefield')).toHaveLength(2);
    const s1 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Tower'], battlefield: ['Test Eye'] }, p2: { battlefield: ['Test Tower'] } } });
    s = settle(act(s1, { type: 'playLand', player: 'p1', card: find(s1, 'Test Tower', 'hand') }));
    const towers = findAll(s, 'Test Tower', 'battlefield');
    expect(towers).toHaveLength(1);
    expect(s.objects[towers[0]!]!.controller).toBe('p1');
  });
});

// ---- Aura Barbs -------------------------------------------------------------------------------------------------------------------------------------------------

const BARBS = card('Test Barbs', 'Instant — Arcane', "Each enchantment deals 2 damage to its controller, then each Aura attached to a creature deals 2 damage to the creature it's attached to.");
const HALO = card('Test Halo', 'Enchantment', '');
const BOON = card('Test Boon', 'Enchantment — Aura', 'Enchant creature');
const TERRAIN = card('Test Terrain', 'Enchantment — Aura', 'Enchant land');

describe('CR 120.3, 303.4 (Aura Barbs): each enchantment hits its controller, then each Aura on a creature hits that creature', () => {
  const defs = [BARBS, HALO, BOON, TERRAIN, HOUND, TOWER];
  const attach = (s: GameState, aura: string, host: string, hostOwner: PlayerId): void => {
    const a = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === aura && o.zone === 'battlefield' && o.attachedTo === undefined)!;
    a.attachedTo = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === host && o.zone === 'battlefield' && o.controller === hostOwner)!.id as never;
  };
  it('is automated', () => expect(full(BARBS)).toBe(true));
  it('the controller of each enchantment takes 2 for each of them; an Aura on a creature also deals 2 to that creature, whoever controls it; an Aura on a land deals none to the land', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Barbs'], battlefield: ['Test Halo'] }, p2: { battlefield: ['Test Boon', 'Test Terrain', 'Test Tower'] }, p3: { battlefield: ['Test Hound', 'Test Hound'] } },
      setup: (g) => { attach(g, 'Test Boon', 'Test Hound', 'p3'); attach(g, 'Test Terrain', 'Test Tower', 'p2'); } });
    const s = cast(s0, 'Test Barbs');
    expect(lifeOf(s, 'p1')).toBe(18); // the Halo
    expect(lifeOf(s, 'p2')).toBe(16); // the Boon and the Terrain
    expect(lifeOf(s, 'p3')).toBe(20);
    expect(lifeOf(s, 'p4')).toBe(20);
    const hounds = mine(s, 'Test Hound', 'p3').map((id) => s.objects[id]!.damage).sort();
    expect(hounds).toEqual([0, 2]); // only the enchanted Hound
    expect(s.objects[find(s, 'Test Tower', 'battlefield')]!.damage ?? 0).toBe(0);
  });
  it('with no enchantment nothing is dealt (the negative case)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Barbs'] }, p3: { battlefield: ['Test Hound'] } } });
    const s = cast(s0, 'Test Barbs');
    expect([lifeOf(s, 'p1'), lifeOf(s, 'p2'), lifeOf(s, 'p3')]).toEqual([20, 20, 20]);
    expect(s.objects[find(s, 'Test Hound', 'battlefield')]!.damage).toBe(0);
  });
});

// ---- Break the Ice ----------------------------------------------------------------------------------------------------------------------------------------------

const ICE = card('Test Icebreaker', 'Sorcery', 'Destroy target land that is snow or could produce {C}.');
const TUNDRA = card('Test Tundra', 'Snow Land', '{T}: Add {W}.');
const QUARRY = card('Test Quarry', 'Land', '{T}: Add {C}.');
const PRISM = card('Test Prism', 'Land', '{T}: Add one mana of any color.');
const POOL = card('Test Pool', 'Land', '{T}: Add one mana of any type that a land you control could produce.');
const KEEP = card('Test Keep', 'Land', '{T}: Add {C}.\n{1}, {T}: Add {R}.');

describe('CR 205.4a, 106.7 (Break the Ice): "target land that is snow or could produce {C}"', () => {
  const defs = [ICE, TUNDRA, QUARRY, PRISM, POOL, KEEP, GROVE];
  const legalFor = (zones: Record<string, unknown>): { s: GameState; d: string } => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Icebreaker'] }, ...zones } as never });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Icebreaker', 'hand', 'p1') });
    return { s: s0, d: s.pending?.kind === 'chooseTargets' ? JSON.stringify(s.pending) : '' };
  };
  it('is automated', () => expect(full(ICE)).toBe(true));
  it('a snow land, a land that makes {C} (also tapped, also beside another ability) are legal targets; a basic Forest and an any-color land are not', () => {
    const { s, d } = legalFor({ p2: { battlefield: ['Test Tundra', { name: 'Test Quarry', tapped: true }, 'Test Keep', 'Test Grove', 'Test Prism'] } });
    for (const n of ['Test Tundra', 'Test Quarry', 'Test Keep']) expect(d, n).toContain(find(s, n, 'battlefield'));
    for (const n of ['Test Grove', 'Test Prism']) expect(d, n).not.toContain(find(s, n, 'battlefield'));
  });
  it('a land that makes "any type that a land you control could produce" counts exactly when one of that player\'s lands makes {C}', () => {
    const withC = legalFor({ p2: { battlefield: ['Test Pool', 'Test Quarry'] } });
    expect(withC.d).toContain(find(withC.s, 'Test Pool', 'battlefield'));
    const without = legalFor({ p2: { battlefield: ['Test Pool', 'Test Grove'] }, p3: { battlefield: ['Test Quarry'] } });
    expect(without.d).not.toContain(find(without.s, 'Test Pool', 'battlefield')); // another player's Quarry does not make the Pool produce {C}
    expect(without.d).toContain(find(without.s, 'Test Quarry', 'battlefield'));
  });
  it('review: a land with "{T}: Add {C}" and a second mana ability the engine cannot read that way (devotion to a color) is still a legal target', () => {
    const shrine = card('Test Shrine', 'Legendary Land', '{T}: Add {C}.\n{2}, {T}: Choose a color. Add an amount of mana of that color equal to your devotion to that color.');
    const s0 = mpScenario({ players: 4, defs: [...defs, shrine], zones: { p1: { hand: ['Test Icebreaker'] }, p2: { battlefield: ['Test Shrine'] } } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Icebreaker', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(JSON.stringify(s.pending)).toContain(find(s0, 'Test Shrine', 'battlefield'));
  });
  it('the target is destroyed', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Icebreaker'] }, p2: { battlefield: ['Test Quarry', 'Test Grove'] } } });
    const s = cast(s0, 'Test Icebreaker', { targets: [[{ kind: 'object', id: find(s0, 'Test Quarry', 'battlefield') }]] });
    expect(findAll(s, 'Test Quarry', 'battlefield')).toHaveLength(0);
    expect(findAll(s, 'Test Grove', 'battlefield')).toHaveLength(1);
  });
});
