/**
 * edh-b-39 (Commander group B, EDHREC ranks 10,001-30,000): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (invented names, the cards' wordings, design 6.10), in four-player games. Scryfall rulings fetched 2026-11-10.
 *
 *   CR 702.16a, 702.16j, 608.2d, 614.15  "Target permanent you control gains protection from the color of your choice until end of turn. Fateful hour — If you have 5 or less life,
 *                                        instead you and each permanent you control gain protection from the color of your choice until end of turn." (Faith's Shield; rulings
 *                                        2011-01-22: it targets a permanent whatever your life; ONE color is chosen, as it resolves; a player with protection from a color can't be
 *                                        damaged, enchanted or targeted by anything of that color)
 *   CR 202.3, 115.1, 608.2c, 608.2h      "Return X target cards with different mana values from your graveyard to your hand. If eight or more cards were returned to your hand
 *                                        this way, your life total becomes equal to your starting life total. Exile ~." (Long Rest)
 *   CR 118.12, 101.4, 603.4, 701.26a     "At the beginning of each combat, if ~ is untapped, any opponent may tap an untapped creature they control. If they do, tap ~ and create a 1/1
 *                                        blue Fish creature token with \"This token can't be blocked.\"" (Reservoir Kraken; ruling 2022-04-29: each opponent in turn order may tap, even after
 *                                        another did; at most one Fish each combat)
 *   CR 111.1, 608.2c, 608.2h, 122.1f     "Create an X/X green Phyrexian Wurm creature token with trample and toxic 1, where X is the amount of mana spent to cast this spell. Then for
 *                                        each opponent with three or more poison counters, you create another one of those tokens." (Wurmquake; ruling 2023-02-04: the first
 *                                        token is created before the rest, which enter together)
 *   CR 122.1, 608.2d, 603.12             "At the beginning of each player's upkeep, that player may put a doom counter on ~ or remove a doom counter from it. Then if it has three or more
 *                                        doom counters on it, sacrifice ~. When you do, it deals 6 damage to each creature." (Lavabrink Floodgates; rulings 2020-04-17: the player
 *                                        whose upkeep it is may put one, remove one or do nothing; it is sacrificed only while this ability resolves)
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
interface Script { targets?: Target[][]; objects?: ((options: ObjectId[], s: GameState) => ObjectId[])[]; names?: string[]; colors?: string[]; options?: string[]; numbers?: number[]; yes?: boolean[]; seen?: { names: string[][]; objects: { player: PlayerId; options: ObjectId[] }[] } }
/** Answer every decision that is not a priority decision: targets, object choices and option choices from the script (in order), costs paid automatically. */
function drive(s0: GameState, script: Script): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: script.targets?.shift() ?? [] } as unknown as DecisionAnswer);
    else if (p.kind === 'chooseObjects') { script.seen?.objects.push({ player: p.player, options: [...p.options] }); const pick = script.objects?.shift(); s = answer(s, { kind: 'chooseObjects', ids: pick ? pick(p.options, s) : p.options.slice(0, p.min) }); }
    else if (p.kind === 'chooseName') { script.seen?.names.push([...(p.options ?? [])]); s = answer(s, { kind: 'chooseName', name: script.names?.shift() ?? p.options![0]! } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseOption') { const opts = p.options as { id: string; label: string }[]; const want = script.options?.shift(); const pick = want === undefined ? opts[0] : opts.find((o) => o.label === want || o.label.split(' ')[0]!.toLowerCase() === want); if (pick === undefined) throw new Error(`no option ${want} among ${JSON.stringify(opts)}`); s = answer(s, { kind: 'chooseOption', ids: [pick.id] } as unknown as DecisionAnswer); }
    else if (p.kind === 'chooseColor') s = answer(s, { kind: 'chooseColor', color: (script.colors?.shift() ?? 'W') as never });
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

// ---- Faith's Shield ---------------------------------------------------------------------------------------------------------------------------------------------

const SHIELD = card('Test Aegis', 'Instant', 'Target permanent you control gains protection from the color of your choice until end of turn.\nFateful hour — If you have 5 or less life, instead you and each permanent you control gain protection from the color of your choice until end of turn.');
const CUB = card('Test Cub', 'Creature — Bear', '', { pt: ['2', '2'] });
const RELIC = card('Test Relic', 'Artifact', '');
const SHOCK = card('Test Shock', 'Instant', '~ deals 2 damage to any target.', { colors: ['R'] });
const FROST = card('Test Frost', 'Instant', '~ deals 2 damage to any target.', { colors: ['U'] });

describe('CR 702.16a, 702.16j, 614.15 (Faith\'s Shield): protection from one color of your choice, for the target or (5 or less life) for you and each permanent you control', () => {
  const defs = [SHIELD, CUB, RELIC, SHOCK, FROST];
  const prot = (s: GameState, name: string): string[] => charsOfObject(s, s.objects[find(s, name, 'battlefield')]!).keywords.filter((k) => k.keyword === 'protection').map((k) => String(k.quality));
  const zones = { p1: { hand: ['Test Aegis'], battlefield: ['Test Cub', 'Test Relic'] }, p2: { hand: ['Test Shock', 'Test Frost'] } };
  const play = (life: number): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones, setup: (g) => { g.players.find((p) => p.id === 'p1')!.life = life; } });
    return cast(s0, 'Test Aegis', { targets: [[{ kind: 'object', id: find(s0, 'Test Cub', 'battlefield') }]], colors: ['R'] });
  };
  /** May `p2` cast `name` at `p1` now? (the legal targets of its cast) */
  const mayTargetP1 = (s: GameState, name: string): boolean => {
    let t = s;
    for (let g = 0; g < 4 && t.pending?.kind === 'priority' && t.pending.player !== 'p2'; g++) t = pass(t);
    const a = legal(t, 'p2', 'cast').find((x) => t.objects[(x.action as { card: ObjectId }).card]!.defId === name);
    if (a === undefined) return false;
    const d = act(t, a.action as never).pending;
    return d?.kind === 'chooseTargets' && d.players.includes('p1');
  };
  it('is automated', () => expect(full(SHIELD)).toBe(true));
  it('with more than 5 life only the target gains protection from the chosen color; you and your other permanents do not', () => {
    const s = play(20);
    expect(prot(s, 'Test Cub')).toEqual(['color:R']);
    expect(prot(s, 'Test Relic')).toEqual([]);
    expect(mayTargetP1(s, 'Test Shock')).toBe(true);
  });
  it('with exactly 5 life, INSTEAD you and each permanent you control gain protection from the ONE color chosen: a red spell can\'t target you, a blue one can', () => {
    const s = play(5);
    expect(prot(s, 'Test Cub')).toEqual(['color:R']);
    expect(prot(s, 'Test Relic')).toEqual(['color:R']);
    expect(mayTargetP1(s, 'Test Shock')).toBe(false);
    expect(mayTargetP1(s, 'Test Frost')).toBe(true);
  });
  it('6 life is not 5 or less (the negative case)', () => {
    const s = play(6);
    expect(prot(s, 'Test Relic')).toEqual([]);
    expect(mayTargetP1(s, 'Test Shock')).toBe(true);
  });
  it('the protection ends with the turn', () => {
    const s = advanceTo(play(5), 2, 'upkeep');
    expect(prot(s, 'Test Cub')).toEqual([]);
    expect(prot(s, 'Test Relic')).toEqual([]);
  });
});

// ---- Long Rest --------------------------------------------------------------------------------------------------------------------------------------------------

const REST = card('Test Rest', 'Sorcery', 'Return X target cards with different mana values from your graveyard to your hand. If eight or more cards were returned to your hand this way, your life total becomes equal to your starting life total. Exile ~.', { cost: '{X}{G}{G}{G}', colors: ['G'] });
// the same sentences with fixed numbers, cast for {0}: the targets and the count are what is played
const NAP = card('Test Nap', 'Sorcery', 'Return up to three target cards with different mana values from your graveyard to your hand. If two or more cards were returned to your hand this way, your life total becomes equal to your starting life total. Exile ~.');
const ONE_A = card('Test One A', 'Creature — Bear', '', { cost: '{1}', pt: ['1', '1'] });
const ONE_B = card('Test One B', 'Creature — Bear', '', { cost: '{G}', pt: ['1', '1'], colors: ['G'] });
const TWO = card('Test Two', 'Creature — Bear', '', { cost: '{2}', pt: ['2', '2'] });

describe('CR 202.3, 115.1, 608.2c (Long Rest): targets with different mana values, and the count of cards returned this way', () => {
  const defs = [REST, NAP, ONE_A, ONE_B, TWO];
  const start = (): GameState => mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Nap'], graveyard: ['Test One A', 'Test One B', 'Test Two'] } }, setup: (g) => { g.players.find((p) => p.id === 'p1')!.life = 7; } });
  const yard = (s: GameState, n: string): Target => ({ kind: 'object', id: find(s, n, 'graveyard') });
  it('is automated (the card\'s own wording, with X)', () => { expect(full(REST)).toBe(true); expect(full(NAP)).toBe(true); });
  it('two cards with different mana values return: two or more were returned, so the life total becomes the starting life total; the spell is exiled', () => {
    const s0 = start();
    const s = cast(s0, 'Test Nap', { targets: [[yard(s0, 'Test One A'), yard(s0, 'Test Two')]] });
    expect(findAll(s, 'Test One A', 'hand')).toHaveLength(1);
    expect(findAll(s, 'Test Two', 'hand')).toHaveLength(1);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(findAll(s, 'Test Nap', 'exile')).toHaveLength(1);
  });
  it('two cards with the SAME mana value are not a legal set of targets (the negative case)', () => {
    const s0 = start();
    const s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Nap', 'hand') });
    expect(s.pending?.kind).toBe('chooseTargets');
    expect(() => answer(s, { kind: 'chooseTargets', targets: [yard(s0, 'Test One A'), yard(s0, 'Test One B')] } as unknown as DecisionAnswer)).toThrow();
  });
  it('one card returned is fewer than two: the life total stays (the negative case)', () => {
    const s0 = start();
    const s = cast(s0, 'Test Nap', { targets: [[yard(s0, 'Test Two')]] });
    expect(findAll(s, 'Test Two', 'hand')).toHaveLength(1);
    expect(lifeOf(s, 'p1')).toBe(7);
    expect(findAll(s, 'Test Nap', 'exile')).toHaveLength(1);
  });
});

// ---- Reservoir Kraken -------------------------------------------------------------------------------------------------------------------------------------------

const KRAKEN = card('Test Kraken', 'Creature — Kraken', 'Trample\nAt the beginning of each combat, if ~ is untapped, any opponent may tap an untapped creature they control. If they do, tap ~ and create a 1/1 blue Fish creature token with "This token can\'t be blocked."', { pt: ['6', '6'], colors: ['U'] });

describe('CR 118.12, 101.4, 603.4 (Reservoir Kraken): any opponent may tap an untapped creature they control; if they do, tap it and create a Fish', () => {
  const defs = [KRAKEN, CUB];
  const combat = (zones: Record<string, unknown>, yes: boolean[]): { s: GameState; script: Script } => {
    const script: Script = { yes };
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Kraken'] }, ...zones } as never });
    return { s: settle(advanceTo(s0, 1, 'beginCombat'), script), script };
  };
  const tapped = (s: GameState, name: string, who: PlayerId): boolean[] => mine(s, name, who).map((id) => s.objects[id]!.tapped === true);
  const fish = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => charsOfObject(s, s.objects[id]!).subtypes.includes('Fish'));
  it('is automated', () => expect(full(KRAKEN)).toBe(true));
  it('every opponent is offered it in turn order, also after one has tapped (ruling 2022-04-29): both may tap, the Kraken is tapped and ONE Fish is created for its controller', () => {
    const { s, script } = combat({ p2: { battlefield: ['Test Cub'] }, p3: { battlefield: ['Test Cub'] } }, [true, true]);
    expect(tapped(s, 'Test Cub', 'p2')).toEqual([true]);
    expect(tapped(s, 'Test Cub', 'p3')).toEqual([true]);
    expect(tapped(s, 'Test Kraken', 'p1')).toEqual([true]);
    expect(fish(s)).toHaveLength(1);
    expect(s.objects[fish(s)[0]!]!.controller).toBe('p1');
    expect(script.yes).toEqual([]); // both were asked
  });
  it('an opponent who declines passes the offer on; with everyone declining nothing happens (the negative case)', () => {
    const second = combat({ p2: { battlefield: ['Test Cub'] }, p3: { battlefield: ['Test Cub'] } }, [false, true]);
    expect(tapped(second.s, 'Test Cub', 'p2')).toEqual([false]);
    expect(tapped(second.s, 'Test Cub', 'p3')).toEqual([true]);
    expect(tapped(second.s, 'Test Kraken', 'p1')).toEqual([true]);
    const none = combat({ p2: { battlefield: ['Test Cub'] }, p3: { battlefield: ['Test Cub'] } }, [false, false]);
    expect(tapped(none.s, 'Test Kraken', 'p1')).toEqual([false]);
    expect(fish(none.s)).toHaveLength(0);
  });
  it('an opponent with no untapped creature can\'t do it; your own creatures don\'t count (the negative cases)', () => {
    const { s } = combat({ p1: { battlefield: ['Test Kraken', 'Test Cub'] }, p2: { battlefield: [{ name: 'Test Cub', tapped: true }] } }, [true, true, true]);
    expect(tapped(s, 'Test Kraken', 'p1')).toEqual([false]);
    expect(tapped(s, 'Test Cub', 'p1')).toEqual([false]);
    expect(fish(s)).toHaveLength(0);
  });
  it('a tapped Kraken does not trigger (the intervening if)', () => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: [{ name: 'Test Kraken', tapped: true }] }, p2: { battlefield: ['Test Cub'] } } as never, setup: (g) => { g.turn.number = 1; } });
    const script: Script = { yes: [true] };
    // (the untap step of turn 1 is over when the scenario starts in the main phase; the Kraken stays tapped)
    const s = settle(advanceTo(s0, 1, 'beginCombat'), script);
    expect(tapped(s, 'Test Cub', 'p2')).toEqual([false]);
    expect(script.yes).toEqual([true]);
  });
});

// ---- Wurmquake --------------------------------------------------------------------------------------------------------------------------------------------------

const QUAKE = card('Test Quake', 'Sorcery', 'Create an X/X green Phyrexian Wurm creature token with trample and toxic 1, where X is the amount of mana spent to cast ~. Then for each opponent with three or more poison counters, you create another one of those tokens.\nFlashback {8}{G}{G}', { cost: '{4}{G}{G}', colors: ['G'] });
// the same two sentences with a fixed token, cast for {0}
const TREMOR = card('Test Tremor', 'Sorcery', 'Create a 2/2 green Wurm creature token with trample. Then for each opponent with three or more poison counters, you create another one of those tokens.');

describe('CR 111.1, 608.2c (Wurmquake): one token, then another one of those tokens for each opponent with three or more poison counters', () => {
  const defs = [QUAKE, TREMOR];
  const wurms = (poison: Record<string, number>): number => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { hand: ['Test Tremor'] } }, setup: (g) => { for (const p of g.players) p.poison = poison[p.id] ?? 0; } });
    const s = cast(s0, 'Test Tremor');
    const made = s.zones.battlefield.filter((id) => charsOfObject(s, s.objects[id]!).subtypes.includes('Wurm'));
    for (const id of made) { expect(s.objects[id]!.controller).toBe('p1'); expect(`${charsOfObject(s, s.objects[id]!).power}/${charsOfObject(s, s.objects[id]!).toughness}`).toBe('2/2'); }
    return made.length;
  };
  it('is automated (the card\'s own wording)', () => { expect(full(QUAKE)).toBe(true); expect(full(TREMOR)).toBe(true); });
  it('two opponents with three or more poison counters: three tokens in all (two poison counters are not three)', () => expect(wurms({ p2: 3, p3: 2, p4: 5 })).toBe(3));
  it('no poisoned opponent: the one token; your own poison counters don\'t count (the negative cases)', () => {
    expect(wurms({})).toBe(1);
    expect(wurms({ p1: 9 })).toBe(1);
  });
});

// ---- Lavabrink Floodgates ---------------------------------------------------------------------------------------------------------------------------------------

const GATES = card('Test Floodgates', 'Artifact', "{T}: Add {R}{R}.\nAt the beginning of each player's upkeep, that player may put a doom counter on ~ or remove a doom counter from it. Then if it has three or more doom counters on it, sacrifice ~. When you do, it deals 6 damage to each creature.");

describe('CR 122.1, 608.2d, 603.12 (Lavabrink Floodgates): the player whose upkeep it is may put a doom counter on it or remove one', () => {
  const defs = [GATES, CUB];
  /** The Floodgates of p1 with `doom` counters, at p2's upkeep (turn 2), with p2's answers. */
  const upkeep = (doom: number, yes: boolean, option?: string): GameState => {
    const s0 = mpScenario({ players: 4, defs, zones: { p1: { battlefield: ['Test Floodgates', 'Test Cub'] }, p3: { battlefield: ['Test Cub'] } }, setup: (g) => { Object.values(g.objects).find((o) => g.defs[o.defId]?.name === 'Test Floodgates')!.counters = { doom: doom } as never; } });
    return settle(advanceTo(s0, 2, 'upkeep'), { yes: [yes], ...(option !== undefined ? { options: [option] } : {}) });
  };
  const doomOf = (s: GameState): number | null => { const id = findAll(s, 'Test Floodgates', 'battlefield')[0]; return id === undefined ? null : ((s.objects[id]!.counters as Record<string, number>)['doom'] ?? 0); };
  it('is automated', () => expect(full(GATES)).toBe(true));
  it('the third doom counter put by the player whose upkeep it is: it is sacrificed and deals 6 damage to each creature', () => {
    const s = upkeep(2, true, 'put');
    expect(doomOf(s)).toBeNull();
    expect(findAll(s, 'Test Floodgates', 'graveyard')).toHaveLength(1);
    expect(findAll(s, 'Test Cub', 'battlefield')).toHaveLength(0); // 6 damage to each 2/2
  });
  it('that player may remove one instead, or do nothing: no sacrifice, no damage (the negative cases)', () => {
    const removed = upkeep(2, true, 'remove');
    expect(doomOf(removed)).toBe(1);
    expect(findAll(removed, 'Test Cub', 'battlefield')).toHaveLength(2);
    const nothing = upkeep(2, false);
    expect(doomOf(nothing)).toBe(2);
  });
  it('a second counter is not three: it stays', () => {
    const s = upkeep(1, true, 'put');
    expect(doomOf(s)).toBe(2);
    expect(findAll(s, 'Test Cub', 'battlefield')).toHaveLength(2);
  });
});
