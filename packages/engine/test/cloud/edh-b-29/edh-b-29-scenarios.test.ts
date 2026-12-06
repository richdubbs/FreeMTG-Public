/**
 * edh-b-29 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings (fetched 2026-11-10): Power Surge (2004-10-04) "This card knows how many were untapped
 * even if it was not on the battlefield at the beginning of the turn."
 *
 *   CR 205.2a, 205.3, 205.4a, 608.2h  "Until end of turn, target non-Brushwagg creature gets +1/+1 for each supertype, card type, and subtype it has." (Embiggen; rulings
 *                                     2022-10-07: the bonus is calculated as it resolves and doesn't change afterwards; all subtypes count; token is not a type)
 *   CR 109.4, 102.2, 101.2, 604.1     "Each opponent who controls more creatures than you can't cast creature spells. The same is true for artifacts and enchantments." and
 *                                     "Each opponent who controls more lands than you can't play lands." (Ward of Bones; ruling 2008-08-01 spells the four bans out)
 *   CR 702.72a, 702.72c, 603.2        "When a Faerie is championed with this creature, tap all lands target player controls." (Mistbind Clique)
 *   CR 702.45a-b, 613.4c, 613.1f      "Each other Samurai creature you control gets +1/+1 for each point of bushido it has." (Takeno, Samurai General; no ruling)
 *   CR 201.2, 101.2, 305.1, 111.4     "Players can't cast spells with the same name as a nontoken permanent." and "Players can't play nonbasic lands with the same name as a
 *                                     nontoken permanent." (Cornered Market; no ruling)
 *   CR 500.1, 110.5, 608.2h           "... deals X damage to that player, where X is the number of untapped lands they controlled at the beginning of this turn." (Power Surge)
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

// ---- Power Surge ------------------------------------------------------------------------------------------------------------------------------------------------

const SURGE = card('Test Surge', 'Enchantment', "At the beginning of each player's upkeep, ~ deals X damage to that player, where X is the number of untapped lands they controlled at the beginning of this turn.");
const FIELD = card('Test Field', 'Land', '');
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });

describe('CR 500.1, 110.5, 608.2h (Power Surge): "X is the number of untapped lands they controlled at the beginning of this turn"', () => {
  const defs = [SURGE, FIELD, GOLEM];
  const upkeepOf = (s: GameState, turn: number): GameState => settle(advanceTo(s, turn, 'upkeep'));
  it('is automated', () => expect(full(SURGE)).toBe(true));
  it('the lands that were untapped as the turn began are counted, not those untapped by the untap step: two untapped and one tapped land deal 2', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Surge', 'Test Field', 'Test Field', 'Test Field'] }, p2: { battlefield: ['Test Field', 'Test Field', { name: 'Test Field', tapped: true }, 'Test Golem'] } } });
    const s = upkeepOf(s0, 2);
    expect(s.turn.activePlayer).toBe('p2');
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(mine(s, 'Test Field', 'p2').every((id) => !s.objects[id]!.tapped)).toBe(true); // all three are untapped now: the count was taken before
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('only THAT player\'s lands count, and only lands (the negative cases): a player with no untapped land takes nothing, whatever the others control', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Surge', 'Test Field', 'Test Field'] }, p2: { battlefield: ['Test Golem', { name: 'Test Field', tapped: true }] }, p3: { battlefield: ['Test Field'] } } });
    const t2 = upkeepOf(s0, 2);
    expect(lifeOf(t2, 'p2')).toBe(20);
    const t3 = upkeepOf(t2, 3);
    expect(lifeOf(t3, 'p3')).toBe(19);
    expect(lifeOf(t3, 'p2')).toBe(20);
  });
  it('each turn has its own count: the controller takes damage for their own untapped lands at their next upkeep', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Surge', 'Test Field', 'Test Field', 'Test Field'] } } });
    const s = upkeepOf(s0, 5);
    expect(s.turn.activePlayer).toBe('p1');
    expect(lifeOf(s, 'p1')).toBe(17);
  });
});

// ---- Embiggen ---------------------------------------------------------------------------------------------------------------------------------------------------

const SWELL = card('Test Swell', 'Instant', 'Until end of turn, target non-Brushwagg creature gets +1/+1 for each supertype, card type, and subtype it has.');
const MAGE = card('Test Mage', 'Legendary Artifact Creature — Human Wizard', '', { pt: ['1', '1'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const WAGG = card('Test Wagg', 'Creature — Brushwagg', '', { pt: ['3', '2'] });
const PLATE = card('Test Plate', 'Instant', 'Target creature becomes an artifact in addition to its other types until end of turn.');

describe('CR 205.2a, 205.3, 205.4a, 608.2h (Embiggen): "target non-Brushwagg creature gets +1/+1 for each supertype, card type, and subtype it has"', () => {
  const defs = [SWELL, MAGE, BEAR, WAGG, PLATE];
  const pt = (s: GameState, id: ObjectId): string => `${charsOfObject(s, s.objects[id]!).power}/${charsOfObject(s, s.objects[id]!).toughness}`;
  it('is automated', () => expect(full(SWELL)).toBe(true));
  it('one supertype, two card types and two subtypes make +5/+5; a plain "Creature - Bear" gets +2/+2', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Swell', 'Test Swell'], battlefield: ['Test Mage', 'Test Bear'] } } });
    const mage = find(s0, 'Test Mage', 'battlefield', 'p1');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = cast(s0, 'Test Swell', { targets: [[{ kind: 'object', id: mage }]] });
    expect(pt(s, mage)).toBe('6/6');
    s = cast(s, 'Test Swell', { targets: [[{ kind: 'object', id: bear }]] });
    expect(pt(s, bear)).toBe('4/4');
    s = advanceTo(s, 2, 'upkeep');
    expect(pt(s, mage)).toBe('1/1');
  });
  it('a Brushwagg is no legal target (the negative case)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Swell'], battlefield: ['Test Wagg', 'Test Bear'] } } });
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Swell', 'hand', 'p1') });
    const d = s.pending!;
    expect(d.kind).toBe('chooseTargets');
    expect(JSON.stringify(d)).not.toContain(find(s0, 'Test Wagg', 'battlefield', 'p1'));
    expect(JSON.stringify(d)).toContain(find(s0, 'Test Bear', 'battlefield', 'p1'));
  });
});

// ---- Ward of Bones ----------------------------------------------------------------------------------------------------------------------------------------------

const WARD = card('Test Ward', 'Artifact', "Each opponent who controls more creatures than you can't cast creature spells. The same is true for artifacts and enchantments.\nEach opponent who controls more lands than you can't play lands.");
const TRINKET = card('Test Trinket', 'Artifact', '');
const CHARM = card('Test Charm', 'Enchantment', '');
const ZAP = card('Test Zap', 'Instant', 'You gain 1 life.');

describe('CR 109.4, 102.2, 101.2 (Ward of Bones): opponents who control more of a kind than you can\'t cast spells of that kind, or play lands', () => {
  const defs = [WARD, TRINKET, CHARM, ZAP, BEAR, GOLEM, FIELD];
  /** The names of the cards `p` may cast or play now, with priority in their own main phase. */
  const playable = (s: GameState, p: PlayerId): string[] => [...new Set([...legal(s, p, 'cast'), ...legal(s, p, 'playLand')].map((a) => s.defs[s.objects[(a.action as { card: ObjectId }).card]!.defId]!.name))].filter((n) => n !== 'Plains').sort(); // (the Plains is the turn's draw)
  const hand = ['Test Bear', 'Test Trinket', 'Test Charm', 'Test Zap', 'Test Field'];
  const turn2 = (p1: string[], p2: string[]): GameState => advanceTo(mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Ward', ...p1] }, p2: { hand, battlefield: p2 } } }), 2, 'main1');
  it('is automated', () => expect(full(WARD)).toBe(true));
  it('an opponent with more creatures than you can\'t cast creature spells, and nothing else is stopped (an artifact creature spell is a creature spell)', () => {
    const s = turn2(['Test Bear'], ['Test Bear', 'Test Bear']);
    expect(s.turn.activePlayer).toBe('p2');
    expect(playable(s, 'p2')).toEqual(['Test Charm', 'Test Field', 'Test Trinket', 'Test Zap']);
  });
  it('a tie is not more (the negative case): with as many creatures, artifacts, enchantments and lands as you, everything may be cast or played', () => {
    const s = turn2(['Test Bear', 'Test Charm', 'Test Field'], ['Test Bear', 'Test Trinket', 'Test Charm', 'Test Field']);
    expect(playable(s, 'p2')).toEqual(['Test Bear', 'Test Charm', 'Test Field', 'Test Trinket', 'Test Zap']);
  });
  it('the same is true for artifacts and for enchantments, each on its own count; more lands stops land plays only', () => {
    const arts = turn2([], ['Test Trinket', 'Test Trinket']);
    expect(playable(arts, 'p2')).toEqual(['Test Bear', 'Test Charm', 'Test Field', 'Test Zap']);
    const ench = turn2([], ['Test Charm']);
    expect(playable(ench, 'p2')).toEqual(['Test Bear', 'Test Field', 'Test Trinket', 'Test Zap']);
    const lands = turn2([], ['Test Field']);
    expect(playable(lands, 'p2')).toEqual(['Test Bear', 'Test Charm', 'Test Trinket', 'Test Zap']);
  });
  it('only opponents of the Ward\'s controller are stopped: its controller with more creatures than everybody casts freely', () => {
    const s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Bear'], battlefield: ['Test Ward', 'Test Bear', 'Test Bear'] }, p2: { battlefield: [] } } });
    expect(playable(s, 'p1')).toEqual(['Test Bear']);
  });
});

// ---- Mistbind Clique --------------------------------------------------------------------------------------------------------------------------------------------

const CLIQUE = card('Test Clique', 'Creature — Faerie Wizard', 'Flash\nFlying\nChampion a Faerie\nWhen a Faerie is championed with ~, tap all lands target player controls.', { pt: ['4', '4'] });
const SPRITE = card('Test Sprite', 'Creature — Faerie Rogue', 'Flying', { pt: ['1', '1'] });
const RIVAL = card('Test Rival', 'Creature — Faerie Soldier', 'Champion a Faerie', { pt: ['3', '3'] });
const BEAR29 = card('Test Cub', 'Creature — Bear', '', { pt: ['2', '2'] });

describe('CR 702.72a, 702.72c (Mistbind Clique): "When a Faerie is championed with this creature, tap all lands target player controls"', () => {
  const defs = [CLIQUE, SPRITE, RIVAL, BEAR29, FIELD];
  const lands = { p2: { battlefield: ['Test Field', 'Test Field', 'Test Cub'] }, p3: { battlefield: ['Test Field'] } };
  const untapped = (s: GameState, who: PlayerId): number => mine(s, 'Test Field', who).filter((id) => !s.objects[id]!.tapped).length;
  it('is automated', () => expect(full(CLIQUE)).toBe(true));
  it('exiling a Faerie for its champion ability taps all lands of the target player, and nobody else\'s; other permanents stay untapped', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Clique'], battlefield: ['Test Sprite', 'Test Field'] }, ...lands } });
    const s = cast(s0, 'Test Clique', { yes: [true], targets: [toPlayer('p2')] });
    expect(find(s, 'Test Sprite', 'exile')).toBeDefined();
    expect(mine(s, 'Test Clique', 'p1')).toHaveLength(1);
    expect(untapped(s, 'p2')).toBe(0);
    expect(mine(s, 'Test Cub', 'p2').every((id) => !s.objects[id]!.tapped)).toBe(true);
    expect(untapped(s, 'p3')).toBe(1);
    expect(untapped(s, 'p1')).toBe(1);
  });
  it('declining to exile sacrifices it and championed nothing (the negative case): no target is asked for and no land is tapped', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Clique'], battlefield: ['Test Sprite'] }, ...lands } });
    const script: Script = { yes: [false], targets: [toPlayer('p2')] };
    const s = cast(s0, 'Test Clique', script);
    expect(script.targets).toHaveLength(1); // never asked
    expect(mine(s, 'Test Clique', 'p1')).toHaveLength(0);
    expect(mine(s, 'Test Sprite', 'p1')).toHaveLength(1);
    expect(untapped(s, 'p2')).toBe(2);
  });
  it('a Faerie championed with ANOTHER permanent does not count (the negative case): "with this creature"', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rival'], battlefield: ['Test Clique', 'Test Sprite'] }, ...lands } });
    const script: Script = { yes: [true], objects: [(o, st) => o.filter((id) => st.objects[id]!.defId === 'Test Sprite')], targets: [toPlayer('p2')] };
    const s = cast(s0, 'Test Rival', script);
    expect(find(s, 'Test Sprite', 'exile')).toBeDefined();
    expect(script.targets).toHaveLength(1);
    expect(untapped(s, 'p2')).toBe(2);
  });
  it('the Clique itself championed with another permanent does not trigger its own ability either: it has left the battlefield', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Rival'], battlefield: ['Test Clique'] }, ...lands } });
    const script: Script = { yes: [true], targets: [toPlayer('p2')] };
    const s = cast(s0, 'Test Rival', script);
    expect(find(s, 'Test Clique', 'exile')).toBeDefined();
    expect(script.targets).toHaveLength(1);
    expect(untapped(s, 'p2')).toBe(2);
  });
});

// ---- Takeno, Samurai General ------------------------------------------------------------------------------------------------------------------------------------

const GENERAL = card('Test General', 'Legendary Creature — Human Samurai', 'Bushido 2\nEach other Samurai creature you control gets +1/+1 for each point of bushido it has.', { pt: ['3', '3'] });
const RONIN = card('Test Ronin', 'Creature — Human Samurai', 'Bushido 1', { pt: ['2', '2'] });
const VETERAN = card('Test Veteran', 'Creature — Fox Samurai', 'Bushido 2\nBushido 1', { pt: ['1', '1'] });
const RECRUIT = card('Test Recruit', 'Creature — Human Samurai', '', { pt: ['2', '1'] });
const DUELIST = card('Test Duelist', 'Creature — Human Warrior', 'Bushido 3', { pt: ['1', '2'] });

describe('CR 702.45a-b, 613.4c (Takeno, Samurai General): "Each other Samurai creature you control gets +1/+1 for each point of bushido it has"', () => {
  const defs = [GENERAL, RONIN, VETERAN, RECRUIT, DUELIST];
  const pt = (s: GameState, name: string, who: PlayerId): string => { const c = charsOfObject(s, s.objects[mine(s, name, who)[0]!]!); return `${c.power}/${c.toughness}`; };
  it('is automated', () => expect(full(GENERAL)).toBe(true));
  it('bushido 1 is one point, bushido 2 and bushido 1 together are three (each instance counts)', () => {
    const s = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test General', 'Test Ronin', 'Test Veteran'] } } });
    expect(pt(s, 'Test Ronin', 'p1')).toBe('3/3');
    expect(pt(s, 'Test Veteran', 'p1')).toBe('4/4');
  });
  it('the negative cases: the General itself ("other"), a Samurai without bushido, a non-Samurai with bushido and an opponent\'s Samurai get nothing', () => {
    const s = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test General', 'Test Recruit', 'Test Duelist'] }, p2: { battlefield: ['Test Ronin'] } } });
    expect(pt(s, 'Test General', 'p1')).toBe('3/3');
    expect(pt(s, 'Test Recruit', 'p1')).toBe('2/1');
    expect(pt(s, 'Test Duelist', 'p1')).toBe('1/2');
    expect(pt(s, 'Test Ronin', 'p2')).toBe('2/2');
  });
  it('two Generals count each other\'s bushido 2, and each adds its own bonus to a third Samurai', () => {
    const s = mpScenario({ players: 4, defs: [...defs, card('Test Marshal', 'Creature — Human Samurai', 'Bushido 2\nEach other Samurai creature you control gets +1/+1 for each point of bushido it has.', { pt: ['3', '3'] })], zones: { p1: { battlefield: ['Test General', 'Test Marshal', 'Test Ronin'] } } });
    expect(pt(s, 'Test General', 'p1')).toBe('5/5');
    expect(pt(s, 'Test Marshal', 'p1')).toBe('5/5');
    expect(pt(s, 'Test Ronin', 'p1')).toBe('4/4');
  });
});

// ---- Cornered Market --------------------------------------------------------------------------------------------------------------------------------------------

const MARKET = card('Test Market', 'Enchantment', "Players can't cast spells with the same name as a nontoken permanent.\nPlayers can't play nonbasic lands with the same name as a nontoken permanent.");
const MIRROR = card('Test Mirror', 'Instant', "Create a token that's a copy of target creature.");
const SMITE = card('Test Smite', 'Instant', 'Destroy target nontoken creature.');
const BASIC = card('Test Basic', 'Basic Land — Forest', '');

describe('CR 201.2, 101.2, 305.1 (Cornered Market): no spells, and no nonbasic lands, with the same name as a nontoken permanent', () => {
  const defs = [MARKET, MIRROR, SMITE, BASIC, SPRITE, BEAR29, FIELD];
  const playable = (s: GameState, p: PlayerId): string[] => [...new Set([...legal(s, p, 'cast'), ...legal(s, p, 'playLand')].map((a) => s.defs[s.objects[(a.action as { card: ObjectId }).card]!.defId]!.name))].filter((n) => n !== 'Plains').sort();
  const hand = ['Test Sprite', 'Test Cub', 'Test Field', 'Test Basic', 'Test Market'];
  it('is automated', () => expect(full(MARKET)).toBe(true));
  it('a spell or nonbasic land named like a nontoken permanent of ANY player is stopped, for every player (the Market itself is such a permanent)', () => {
    const s = mpScenario({ players: 4, defs, zones: { p1: { hand, battlefield: ['Test Market'] }, p3: { battlefield: ['Test Cub', 'Test Field'] } } });
    expect(playable(s, 'p1')).toEqual(['Test Basic', 'Test Sprite']);
    const s2 = advanceTo(mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Market'] }, p2: { hand }, p3: { battlefield: ['Test Cub', 'Test Field'] } } }), 2, 'main1');
    expect(playable(s2, 'p2')).toEqual(['Test Basic', 'Test Sprite']);
  });
  it('a basic land with the same name as a permanent may be played, and names not on the battlefield are free (the negative cases)', () => {
    const s = mpScenario({ players: 4, defs, zones: { p1: { hand, battlefield: ['Test Market', 'Test Basic'] }, p3: { battlefield: [] } } });
    expect(playable(s, 'p1')).toEqual(['Test Basic', 'Test Cub', 'Test Field', 'Test Sprite']);
  });
  it('a token does not count: with only a token of that name left, the spell may be cast again', () => {
    let s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Mirror', 'Test Smite', 'Test Sprite'], battlefield: ['Test Market'] }, p2: { battlefield: ['Test Sprite'] } } });
    const original = find(s, 'Test Sprite', 'battlefield');
    expect(playable(s, 'p1')).toEqual(['Test Mirror', 'Test Smite']);
    s = cast(s, 'Test Mirror', { targets: [[{ kind: 'object', id: original }]] });
    expect(findAll(s, 'Test Sprite', 'battlefield')).toHaveLength(2);
    expect(playable(s, 'p1')).toEqual(['Test Smite']);
    s = cast(s, 'Test Smite', { targets: [[{ kind: 'object', id: original }]] });
    expect(findAll(s, 'Test Sprite', 'battlefield')).toHaveLength(1); // the token
    expect(playable(s, 'p1')).toEqual(['Test Sprite']);
  });
  it('without the Market nothing is stopped', () => {
    const s = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Cub', 'Test Field'] }, p3: { battlefield: ['Test Cub', 'Test Field'] } } });
    expect(playable(s, 'p1')).toEqual(['Test Cub', 'Test Field']);
  });
});
