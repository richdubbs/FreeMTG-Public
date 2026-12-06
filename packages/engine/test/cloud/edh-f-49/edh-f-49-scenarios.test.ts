/**
 * Commander group F, part 4, round edh-f-49 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), three-player games, each with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall
 * rulings could not be fetched.
 *
 *   CR 701.21a, 608.2d, 608.2e, 107.3   "Each player sacrifices a Plains or a white permanent of their choice for each white permanent they control."   (Omen of Fire)
 *   CR 603.7, 603.7c, 120.1, 700.4      "Whenever a creature dealt damage by that creature dies this turn, its controller loses 2 life."                (Touch of Moonglove)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { legalActions } from '../../../src/index';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const handSize = (s: GameState, p: PlayerId): number => (s.zones.hand[p] ?? []).length;
const inZone = (s: GameState, zone: 'hand' | 'graveyard', p: PlayerId, name: string): boolean => (s.zones[zone][p] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name);

interface Picks { targets?: TargetChoice[]; yes?: boolean[]; objects?: ObjectId[] }
/** Answer the decisions in front of us until a player has priority; `yes` answers the yes/no questions in the order they are asked (then yes). What was asked is logged in `asked`. */
function settle(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = s0;
  const yes = [...(p.yes ?? [])];
  for (let guard = 0; s.pending && guard < 40; guard++) {
    const d = s.pending;
    if (d.kind === 'priority' || d.kind === 'declareAttackers' || d.kind === 'declareBlockers') break;
    asked.push(`${d.kind}:${d.player}`);
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.targets ?? [] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes.length > 0 ? yes.shift()! : true });
    else if (d.kind === 'chooseObjects') { asked.push(`options:${[...d.options].sort().join(',')}`); s = answer(s, { kind: 'chooseObjects', ids: p.objects ?? d.options.slice(0, d.min) }); }
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, p: Picks = {}, asked: string[] = []): GameState {
  let s = settle(s0, p, asked);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = settle(pass(s), p, asked);
  return s;
}
const castNow = (s: GameState, name: string, p: Picks = {}, asked: string[] = []): GameState => resolveAll(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), p, asked);

function colored(name: string, type: string, text: string, colors: string[], pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const TITAN = card('Test Titan', 'Creature — Giant', '', { pt: ['6', '6'] });
const RELIC = card('Test Relic', 'Artifact', '');
const DOVE = colored('Test Dove', 'Creature — Bird', '', ['W'], ['1', '1']);
const FIELD = card('Test Field', 'Land — Plains', '{T}: Add {W}.');
const ISLE = card('Test Isle', 'Land — Island', '{T}: Add {U}.');
const HALO = colored('Test Halo', 'Enchantment', '', ['W']);

// ---- Omen of Fire -----------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 701.21a, 608.2e: "Return all Islands to their owners\' hands. Each player sacrifices a Plains or a white permanent of their choice for each white permanent they control."', () => {
  const OMEN = card('Test Omen', 'Instant', "Return all Islands to their owners' hands. Each player sacrifices a Plains or a white permanent of their choice for each white permanent they control.");
  const start = (p2: string[], p3: string[]): GameState => mpScenario({ players: 3, defs: [OMEN, TITAN, RELIC, DOVE, HALO, FIELD, ISLE], zones: { p1: { hand: ['Test Omen'], battlefield: ['Test Field', 'Test Isle', 'Test Relic'] }, p2: { battlefield: p2 }, p3: { battlefield: p3 } } });
  it('is automated', () => expect(full(OMEN)).toBe(true));
  it('a player with two white permanents sacrifices two permanents chosen among their Plains and white permanents (nothing else is offered); a Plains may be chosen in place of a white permanent', () => {
    const s0 = start(['Test Dove', 'Test Halo', 'Test Field', 'Test Relic', 'Test Titan', 'Test Isle'], ['Test Titan']);
    const dove = on(s0, 'Test Dove', 'p2')[0]!, halo = on(s0, 'Test Halo', 'p2')[0]!, plains = on(s0, 'Test Field', 'p2')[0]!;
    const asked: string[] = [];
    const s = castNow(s0, 'Test Omen', { objects: [plains, dove] }, asked);
    expect(asked.filter((a) => a.startsWith('options:'))).toEqual([`options:${[dove, halo, plains].sort().join(',')}`]);
    expect(on(s, 'Test Field', 'p2')).toEqual([]);
    expect(on(s, 'Test Dove', 'p2')).toEqual([]);
    expect(on(s, 'Test Halo', 'p2').length).toBe(1);
    expect(on(s, 'Test Relic', 'p2').length).toBe(1);
    expect(on(s, 'Test Titan', 'p2').length).toBe(1);
    expect(on(s, 'Test Isle', 'p2')).toEqual([]);
    expect(inZone(s, 'hand', 'p2', 'Test Isle')).toBe(true);
    expect(inZone(s, 'hand', 'p1', 'Test Isle')).toBe(true);
  });
  it('a player with no white permanent sacrifices nothing, also with a Plains (the negative case); the caster is a player too', () => {
    const s0 = start(['Test Field', 'Test Titan'], ['Test Relic']);
    const s = castNow(s0, 'Test Omen');
    expect(on(s, 'Test Field', 'p2').length).toBe(1);
    expect(on(s, 'Test Titan', 'p2').length).toBe(1);
    expect(on(s, 'Test Relic', 'p3').length).toBe(1);
    expect(on(s, 'Test Field', 'p1').length).toBe(1);
    expect(on(s, 'Test Relic', 'p1').length).toBe(1);
  });
  it('a player whose only Plains or white permanent is their one white permanent sacrifices it; a player with two white permanents may give two Plains and keep both', () => {
    const s0 = start(['Test Halo', 'Test Titan'], ['Test Dove', 'Test Dove', 'Test Field', 'Test Field', 'Test Field']);
    const plainsP3 = on(s0, 'Test Field', 'p3');
    const s = castNow(s0, 'Test Omen', { objects: plainsP3.slice(0, 2) });
    expect(on(s, 'Test Halo', 'p2')).toEqual([]);
    expect(on(s, 'Test Titan', 'p2').length).toBe(1);
    expect(on(s, 'Test Dove', 'p3').length).toBe(2);
    expect(on(s, 'Test Field', 'p3').length).toBe(1);
  });
});

// ---- Touch of Moonglove -----------------------------------------------------------------------------------------------------------------------------------------

describe('CR 603.7c, 120.1: "Target creature you control gets +1/+0 and gains deathtouch until end of turn. Whenever a creature dealt damage by that creature dies this turn, its controller loses 2 life."', () => {
  const GLOVE = card('Test Glove', 'Instant', 'Target creature you control gets +1/+0 and gains deathtouch until end of turn. Whenever a creature dealt damage by that creature dies this turn, its controller loses 2 life.');
  const ARCHER = card('Test Archer', 'Creature — Elf Archer', '{0}: ~ deals 1 damage to target creature.', { pt: ['1', '1'] });
  const SLINGER = card('Test Slinger', 'Creature — Goblin', '{0}: ~ deals 1 damage to target creature.', { pt: ['1', '1'] });
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const start = (): GameState => mpScenario({ players: 3, defs: [GLOVE, ARCHER, SLINGER, DOOM, TITAN, DOVE], zones: { p1: { hand: ['Test Glove', 'Test Doom'], battlefield: ['Test Archer', 'Test Slinger'] }, p2: { battlefield: ['Test Titan', 'Test Dove'] }, p3: { battlefield: ['Test Titan', 'Test Dove'] } } });
  const shoot = (s: GameState, by: ObjectId, at: ObjectId): GameState => {
    const a = legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === by);
    expect(a, 'the damage ability is offered').toBeDefined();
    return resolveAll(act(s, a!.action as never), { targets: [obj(at)] });
  };
  it('is automated', () => expect(full(GLOVE)).toBe(true));
  it('creatures the chosen creature deals damage to and that die this turn: each one\'s controller loses 2 life, per creature', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!;
    let s = castNow(s0, 'Test Glove', { targets: [obj(archer)] });
    s = shoot(s, archer, on(s, 'Test Titan', 'p2')[0]!);
    expect(on(s, 'Test Titan', 'p2')).toEqual([]);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 2);
    s = shoot(s, archer, on(s, 'Test Titan', 'p3')[0]!);
    s = shoot(s, archer, on(s, 'Test Dove', 'p3')[0]!);
    expect(life(s, 'p3')).toBe(life(s0, 'p3') - 4);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
  it('a creature another creature dealt damage to, or one that dies undamaged, costs no life (the negative cases)', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!, slinger = on(s0, 'Test Slinger', 'p1')[0]!;
    let s = castNow(s0, 'Test Glove', { targets: [obj(archer)] });
    s = shoot(s, slinger, on(s, 'Test Dove', 'p2')[0]!);
    expect(on(s, 'Test Dove', 'p2')).toEqual([]);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
    s = castNow(s, 'Test Doom', { targets: [obj(on(s, 'Test Titan', 'p3')[0]!)] });
    expect(on(s, 'Test Titan', 'p3')).toEqual([]);
    expect(life(s, 'p3')).toBe(life(s0, 'p3'));
  });
  it('damage the creature dealt earlier in the turn counts, also when the creature dies later of something else (CR 120.1: "dealt damage by that creature ... this turn")', () => {
    const s0 = start();
    const archer = on(s0, 'Test Archer', 'p1')[0]!;
    let s = shoot(s0, archer, on(s0, 'Test Titan', 'p2')[0]!);
    expect(on(s, 'Test Titan', 'p2').length).toBe(1);
    s = castNow(s, 'Test Glove', { targets: [obj(archer)] });
    s = castNow(s, 'Test Doom', { targets: [obj(on(s, 'Test Titan', 'p2')[0]!)] });
    expect(on(s, 'Test Titan', 'p2')).toEqual([]);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 2);
  });
  it('without the spell nothing is lost', () => {
    const s0 = start();
    const s = shoot(s0, on(s0, 'Test Archer', 'p1')[0]!, on(s0, 'Test Dove', 'p2')[0]!);
    expect(on(s, 'Test Dove', 'p2')).toEqual([]);
    expect(life(s, 'p2')).toBe(life(s0, 'p2'));
  });
});
