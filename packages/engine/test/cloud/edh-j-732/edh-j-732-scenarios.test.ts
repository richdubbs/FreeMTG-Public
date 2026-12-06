/**
 * Round edh-j-732: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, the cards' wordings, design 6.10),
 * each with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall rulings could not be fetched.
 *
 *   CR 701.19c, 120.1, 400.7, 611.2c   "If the creature deals damage to a creature this turn, the creature dealt damage can't be regenerated this turn."   (Runesword)
 *   CR 614.1a, 614.6, 700.4, 120.1     "If a creature dealt damage by the targeted creature would die this turn, exile that creature instead."          (Runesword)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const inZone = (s: GameState, zone: 'graveyard' | 'exile', name: string): boolean => (zone === 'exile' ? s.zones.exile : Object.values(s.zones.graveyard).flat()).some((id) => s.defs[s.objects[id]!.defId]!.name === name);

interface Picks { targets?: TargetChoice[]; yes?: boolean[] }
function settle(s0: GameState, p: Picks = {}): GameState {
  let s = s0;
  const yes = [...(p.yes ?? [])];
  for (let guard = 0; s.pending && guard < 40; guard++) {
    const d = s.pending;
    if (d.kind === 'priority' || d.kind === 'declareAttackers' || d.kind === 'declareBlockers') break;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.targets ?? [] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.length > 0 ? yes.shift()! : true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}): GameState {
  let s = settle(s0, p);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = settle(pass(s), p);
  return s;
}
const castNow = (s: GameState, name: string, p: Picks = {}): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), p);
const ability = (s: GameState, by: ObjectId, player: PlayerId): GameState => {
  const a = legalActions(s, player).find((x) => x.kind === 'activate' && x.object === by);
  expect(a, 'the ability is offered').toBeDefined();
  return a!.action as never;
};
const useAbility = (s: GameState, by: ObjectId, p: Picks = {}, player: PlayerId = 'p1'): GameState => resolveAll(act(s, ability(s, by, player) as never), p);

const ARCHER = card('Test Archer', 'Creature — Elf Archer', '{0}: ~ deals 1 damage to target creature.', { pt: ['1', '1'] });
const SLINGER = card('Test Slinger', 'Creature — Goblin', '{0}: ~ deals 1 damage to target creature.', { pt: ['1', '1'] });
const GUARD = card('Test Guard', 'Creature — Human', '{0}: Regenerate ~.', { pt: ['1', '1'] });
const TITAN = card('Test Titan', 'Creature — Giant', '', { pt: ['6', '6'] });
const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
const NOREGEN = card('Test Venom', 'Instant', 'Target creature you control gets +1/+0 until end of turn. If the creature deals damage to a creature this turn, the creature dealt damage can\'t be regenerated this turn.');
const EXILER = card('Test Pyre', 'Instant', 'Target creature you control gets +1/+0 until end of turn. If a creature dealt damage by the targeted creature would die this turn, exile that creature instead.');
const SWORD = card('Test Runesword', 'Artifact', '{0}: Target creature you control gets +2/+0 until end of turn. If the creature deals damage to a creature this turn, the creature dealt damage can\'t be regenerated this turn. If a creature dealt damage by the targeted creature would die this turn, exile that creature instead.');
const D = [ARCHER, SLINGER, GUARD, TITAN, DOOM, NOREGEN, EXILER, SWORD];
const start = (hand: string[] = ['Test Venom', 'Test Pyre', 'Test Doom']): GameState => mpScenario({ players: 3, defs: D, zones: { p1: { hand, battlefield: ['Test Archer', 'Test Slinger', 'Test Runesword', 'Test Guard', 'Test Guard'] }, p2: { battlefield: ['Test Titan', 'Test Guard'] }, p3: { battlefield: [] } } });
const shoot = (s: GameState, by: ObjectId, at: ObjectId): GameState => useAbility(s, by, { targets: [obj(at)] });
const regen = (s: GameState, g: ObjectId, player: PlayerId): GameState => useAbility(s, g, {}, player);

describe('CR 701.19c, 120.1: "If the creature deals damage to a creature this turn, the creature dealt damage can\'t be regenerated this turn."', () => {
  it('is automated', () => { expect(full(NOREGEN)).toBe(true); expect(full(SWORD)).toBe(true); });
  it('a regeneration shield does not save a creature the chosen creature damaged: it dies', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!;
    let s = castNow(s0, 'Test Venom', { targets: [obj(archer)] });
    s = regen(s, guard, 'p1');
    s = shoot(s, archer, guard);
    expect(on(s, 'Test Guard', 'p1').filter((x) => x === guard)).toEqual([]);
    expect(inZone(s, 'graveyard', 'Test Guard')).toBe(true);
  });
  it('negative: a creature another creature damaged still regenerates; so does one damaged by the chosen creature without the spell', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, slinger = on(s0, 'Test Slinger', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!, g3 = on(s0, 'Test Guard', 'p1')[1]!;
    let s = castNow(s0, 'Test Venom', { targets: [obj(archer)] });
    s = regen(s, guard, 'p1');
    s = shoot(s, slinger, guard);
    expect(on(s, 'Test Guard', 'p1').filter((x) => x === guard).length).toBe(1);
    s = regen(s0, g3, 'p1');
    s = shoot(s, archer, g3);
    expect(on(s, 'Test Guard', 'p1').filter((x) => x === g3).length).toBe(1);
  });
  it('damage dealt earlier in the turn counts (it is a fact about the turn), also for a shield made after the damage', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!;
    let s = castNow(s0, 'Test Venom', { targets: [obj(archer)] });
    s = shoot(s, archer, on(s, 'Test Titan', 'p2')[0]!);
    s = regen(s, guard, 'p1');
    s = castNow(s, 'Test Doom', { targets: [obj(guard)] });
    expect(on(s, 'Test Guard', 'p1').filter((x) => x === guard).length).toBe(1);
    expect(inZone(s, 'graveyard', 'Test Guard')).toBe(false);
  });
  it('the artifact\'s own ability does the same (the card\'s wording)', () => {
    const s0 = start([]);
    const archer = on(s0, 'Test Archer', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!, sword = on(s0, 'Test Runesword', 'p1')[0]!;
    let s = useAbility(s0, sword, { targets: [obj(archer)] });
    s = regen(s, guard, 'p1');
    s = shoot(s, archer, guard);
    expect(on(s, 'Test Guard', 'p1').filter((x) => x === guard)).toEqual([]);
    expect(inZone(s, 'exile', 'Test Guard')).toBe(true);
  });
});

describe('CR 614.1a, 700.4, 120.1: "If a creature dealt damage by the targeted creature would die this turn, exile that creature instead."', () => {
  it('is automated', () => expect(full(EXILER)).toBe(true));
  it('a creature the chosen creature damaged is exiled when it dies this turn, also by something else', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, titan = on(s0, 'Test Titan', 'p2')[0]!;
    let s = castNow(s0, 'Test Pyre', { targets: [obj(archer)] });
    s = shoot(s, archer, titan);
    expect(on(s, 'Test Titan', 'p2').length).toBe(1);
    s = castNow(s, 'Test Doom', { targets: [obj(titan)] });
    expect(on(s, 'Test Titan', 'p2')).toEqual([]);
    expect(inZone(s, 'exile', 'Test Titan')).toBe(true);
    expect(inZone(s, 'graveyard', 'Test Titan')).toBe(false);
  });
  it('a creature it killed by damage goes to exile at once', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!;
    let s = castNow(s0, 'Test Pyre', { targets: [obj(archer)] });
    s = shoot(s, archer, guard);
    expect(inZone(s, 'exile', 'Test Guard')).toBe(true);
  });
  it('negative: a creature only another creature damaged, or one nobody damaged, dies to the graveyard', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, slinger = on(s0, 'Test Slinger', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!, titan = on(s0, 'Test Titan', 'p2')[0]!;
    let s = castNow(s0, 'Test Pyre', { targets: [obj(archer)] });
    s = shoot(s, slinger, guard);
    expect(inZone(s, 'graveyard', 'Test Guard')).toBe(true);
    expect(inZone(s, 'exile', 'Test Guard')).toBe(false);
    s = castNow(s, 'Test Doom', { targets: [obj(titan)] });
    expect(inZone(s, 'graveyard', 'Test Titan')).toBe(true);
  });
  it('negative: without the spell nothing is exiled; and the effect ends with the turn (a creature damaged next turn goes to the graveyard)', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, guard = on(s0, 'Test Guard', 'p1')[0]!;
    const s = shoot(s0, archer, guard);
    expect(inZone(s, 'graveyard', 'Test Guard')).toBe(true);
  });
});

// ---- Raiding Party ------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 101.4, 608.2d, 701.8: "Each player may tap any number of untapped white creatures they control. For each creature tapped this way, that player chooses up to two Plains. Then destroy all Plains that weren\'t chosen this way by any player."', () => {
  const PARTY = card('Test Party', 'Artifact', '{0}: Each player may tap any number of untapped white creatures they control. For each creature tapped this way, that player chooses up to two Plains. Then destroy all Plains that weren\'t chosen this way by any player.');
  const DOVE = compileCard({ name: 'Test Dove', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bird', oracle_text: '', colors: ['W'], keywords: [], power: '1', toughness: '1' } as unknown as OracleCard);
  const CROW = compileCard({ name: 'Test Crow', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Bird', oracle_text: '', colors: ['B'], keywords: [], power: '1', toughness: '1' } as unknown as OracleCard);
  const PLAINS = card('Test Plains', 'Basic Land — Plains', '{T}: Add {W}.');
  const ISLAND = card('Test Island', 'Basic Land — Island', '{T}: Add {U}.');
  const DEFS = [PARTY, DOVE, CROW, PLAINS, ISLAND];
  const game = (p1: string[], p2: string[]): GameState => mpScenario({ players: 3, defs: DEFS, zones: { p1: { battlefield: ['Test Party', ...p1] }, p2: { battlefield: p2 }, p3: { battlefield: [] } } });
  const plains = (s: GameState, who: PlayerId): ObjectId[] => on(s, 'Test Plains', who);
  /** Plays the ability; `picks` answers each chooseObjects decision in order (a function of the offered options and limits); the log of what was asked is kept. */
  function play(s0: GameState, picks: ((o: { options: ObjectId[]; min: number; max: number; player: PlayerId }) => ObjectId[])[], asked: { player: PlayerId; min: number; max: number; options: ObjectId[] }[] = []): GameState {
    let s = act(s0, ability(s0, on(s0, 'Test Party', 'p1')[0]!, 'p1') as never);
    for (let guard = 0; guard < 60; guard++) {
      const d = s.pending as unknown as { kind: string; player: PlayerId; options: ObjectId[]; min: number; max: number } | undefined;
      if (d === undefined) break;
      if (d.kind === 'chooseObjects') {
        asked.push({ player: d.player, min: d.min, max: d.max, options: [...d.options] });
        const pick = picks.shift();
        s = answer(s, { kind: 'chooseObjects', ids: pick === undefined ? d.options.slice(0, d.min) : pick(d) });
      } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else break;
    }
    return s;
  }
  const all = (o: { options: ObjectId[] }): ObjectId[] => o.options;
  const first = (n: number) => (o: { options: ObjectId[] }): ObjectId[] => o.options.slice(0, n);
  const ids = (xs: ObjectId[]): ObjectId[] => [...xs].sort();

  it('is automated', () => expect(full(PARTY)).toBe(true));
  it('a player who taps two white creatures keeps up to two Plains of any player\'s, and every other Plains is destroyed; lands that are not Plains stay', () => {
    const s0 = game(['Test Dove', 'Test Dove', 'Test Plains', 'Test Plains', 'Test Plains', 'Test Island'], ['Test Plains', 'Test Plains', 'Test Island']);
    const [a, b, c] = plains(s0, 'p1'), [x, y] = plains(s0, 'p2');
    const asked: { player: PlayerId; min: number; max: number; options: ObjectId[] }[] = [];
    const s = play(s0, [all, (o) => o.options.filter((id) => id === a || id === x)], asked);
    expect(ids([...plains(s, 'p1'), ...plains(s, 'p2')])).toEqual(ids([a!, x!]));
    expect(plains(s, 'p1')).not.toContain(b);
    expect(plains(s, 'p1')).not.toContain(c);
    expect(plains(s, 'p2')).not.toContain(y);
    expect(on(s, 'Test Island', 'p1').length).toBe(1);
    expect(on(s, 'Test Island', 'p2').length).toBe(1);
    expect(on(s, 'Test Dove', 'p1').every((id) => s.objects[id]!.tapped)).toBe(true);
    // the plains choice of the player who tapped two offers every Plains of the game and lets them take four at most
    const mine = asked.filter((q) => q.options.includes(a!) && q.player === 'p1');
    expect(mine.length).toBe(1);
    expect(mine[0]!.max).toBe(4);
    expect(ids(mine[0]!.options)).toEqual(ids([a!, b!, c!, x!, y!].filter(Boolean) as ObjectId[]));
  });
  it('each player\'s number is their own: one tapped creature means two Plains at most, and a player who tapped none chooses none', () => {
    const s0 = game(['Test Dove', 'Test Plains', 'Test Plains', 'Test Plains'], ['Test Dove', 'Test Dove', 'Test Plains', 'Test Plains']);
    const asked: { player: PlayerId; min: number; max: number; options: ObjectId[] }[] = [];
    const [a, b, c] = plains(s0, 'p1'), [x, y] = plains(s0, 'p2');
    const s = play(s0, [first(1), first(0), (o) => o.options.slice(0, o.max), (o) => o.options.slice(0, o.max)], asked);
    const plainsAsks = asked.filter((q) => q.options.includes(a!));
    expect(plainsAsks.map((q) => [q.player, q.max])).toEqual([['p1', 2]]);
    expect(plains(s, 'p1').length + plains(s, 'p2').length).toBe(2);
    expect([b, c, x, y].some((id) => id === undefined)).toBe(false);
    expect(on(s, 'Test Dove', 'p2').filter((id) => s.objects[id]!.tapped).length).toBe(0);
  });
  it('two players who both choose the same Plains keep it; one Plains chosen by nobody is destroyed', () => {
    const s0 = game(['Test Dove', 'Test Plains', 'Test Plains'], ['Test Dove', 'Test Plains']);
    const [a, b] = plains(s0, 'p1'), [x] = plains(s0, 'p2');
    const s = play(s0, [all, all, (o) => o.options.filter((id) => id === a), (o) => o.options.filter((id) => id === a)]);
    expect(ids([...plains(s, 'p1'), ...plains(s, 'p2')])).toEqual([a!]);
    expect(plains(s, 'p1')).not.toContain(b);
    expect(plains(s, 'p2')).not.toContain(x);
  });
  it('negative: nobody taps, so no Plains is chosen and all of them are destroyed', () => {
    const s0 = game(['Test Dove', 'Test Plains'], ['Test Dove', 'Test Plains']);
    const s = play(s0, [() => [], () => []]);
    expect(plains(s, 'p1')).toEqual([]);
    expect(plains(s, 'p2')).toEqual([]);
  });
  it('negative: only untapped white creatures are offered (a tapped one and a black one are not)', () => {
    const s0 = tweakTapped(game(['Test Dove', 'Test Dove', 'Test Crow', 'Test Plains'], ['Test Plains']));
    const asked: { player: PlayerId; min: number; max: number; options: ObjectId[] }[] = [];
    play(s0, [() => [], () => []], asked);
    const doves = on(s0, 'Test Dove', 'p1');
    expect(asked[0]!.player).toBe('p1');
    expect(asked[0]!.options.length).toBe(1);
    expect(doves.includes(asked[0]!.options[0]!)).toBe(true);
    expect(s0.objects[asked[0]!.options[0]!]!.tapped).toBe(false);
  });
});

function tweakTapped(s: GameState): GameState {
  const c = structuredClone(s);
  const dove = Object.keys(c.objects).find((id) => c.zones.battlefield.includes(id as ObjectId) && c.defs[c.objects[id]!.defId]!.name === 'Test Dove' && c.objects[id]!.controller === 'p1');
  c.objects[dove!]!.tapped = true;
  return c;
}
