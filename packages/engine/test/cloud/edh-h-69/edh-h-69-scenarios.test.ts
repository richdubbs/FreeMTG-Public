/**
 * Commander group F, third wave, round edh-h-69: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), with its negative cases. CR cites from memory (unverified).
 *
 *   CR 615.12, 614.9, 120.3           "~ deals X damage to any target. If ~ would deal damage to a creature, that damage can't be prevented or dealt instead to another permanent
 *                                     or player." (Lava Burst): to a creature the damage is dealt whatever shields and redirections are in force; to a player it is not fixed.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, legalActions, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, life, pass, reject, scenario, zoneNames } from '../../m3/scenario';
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

describe('CR 615.12, 614.9: "~ deals 4 damage to any target. If ~ would deal damage to a creature, that damage can\'t be prevented or dealt instead to another permanent or player." (Lava Burst)', () => {
  const BURST = card('Test Magma Burst', 'Sorcery', "Test Magma Burst deals 4 damage to any target. If Test Magma Burst would deal damage to a creature, that damage can't be prevented or dealt instead to another permanent or player.");
  const WARD = card('Test Ward Spell', 'Instant', 'Prevent all damage that would be dealt to target creature this turn.');
  const TURN = card('Test Turn Spell', 'Instant', 'All damage that would be dealt to target creature this turn is dealt to you instead.');
  const PLAIN = card('Test Plain Burst', 'Sorcery', 'Test Plain Burst deals 4 damage to any target.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
  const D = [BURST, WARD, TURN, PLAIN, BEAR];
  it('is full', () => expect(full(BURST), JSON.stringify(BURST.automation)).toBe(true));
  /** p2 protects its Bear with `shield` in response to p1's burst at `target`. */
  const run = (burst: string, shield: string | null, target: 'bear' | 'p2'): GameState => {
    const s0 = scenario([], { defs: D, p1: { hand: [burst] }, p2: { battlefield: ['Test Bear'], hand: shield !== null ? [shield] : [] } });
    const bear = on(s0, 'Test Bear');
    const aim: Pick = (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [target === 'bear' ? { kind: 'object', id: bear } : { kind: 'player', id: 'p2' }] } : undefined);
    let s = settle(castIt(s0, burst), aim);
    if (shield !== null) {
      s = pass(s); // p1 passes, p2 responds
      s = settle(castIt(s, shield, 'p2'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } : undefined));
    }
    return resolveAll(s, aim);
  };
  it('the creature is dealt the damage (4 on a 2/5 stays alive with 4 marked) although a prevention shield is in force', () => {
    const s = run('Test Magma Burst', 'Test Ward Spell', 'bear');
    expect(s.objects[on(s, 'Test Bear')]!.damage).toBe(4);
  });
  it('the creature is dealt the damage although a redirection of its damage to the player who cast the spell is in force', () => {
    const s = run('Test Magma Burst', 'Test Turn Spell', 'bear');
    expect(s.objects[on(s, 'Test Bear')]!.damage).toBe(4);
    expect(life(s, 'p2')).toBe(20);
  });
  it('negative: an ordinary burst of the same size IS prevented and IS redirected by the same spells', () => {
    const prevented = run('Test Plain Burst', 'Test Ward Spell', 'bear');
    expect(prevented.objects[on(prevented, 'Test Bear')]!.damage ?? 0).toBe(0);
    const turned = run('Test Plain Burst', 'Test Turn Spell', 'bear');
    expect(turned.objects[on(turned, 'Test Bear')]!.damage ?? 0).toBe(0);
    expect(life(turned, 'p2')).toBe(16);
  });
  it('negative: damage to a player is not fixed: a player is dealt 4 as usual', () => {
    const s = run('Test Magma Burst', null, 'p2');
    expect(life(s, 'p2')).toBe(16);
  });
  it('negative: damage to a PLAYER is not fixed: a prevention of damage to the player still applies', () => {
    const SAFE = card('Test Safe Spell', 'Instant', 'Prevent all damage that would be dealt to you this turn.');
    const aim: Pick = (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } : undefined);
    const go = (shield: string): GameState => {
      const s0 = scenario([], { defs: [...D, SAFE], p1: { hand: ['Test Magma Burst'] }, p2: { battlefield: ['Test Bear'], hand: [shield] } });
      let s = settle(castIt(s0, 'Test Magma Burst'), aim);
      s = pass(s);
      s = settle(castIt(s, shield, 'p2'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(s0, 'Test Bear') }] } : undefined));
      return resolveAll(s, aim);
    };
    expect(life(go('Test Safe Spell'), 'p2')).toBe(20);
  });
  it('damage aimed at a player that an effect moves onto a creature (Palisade Giant) is then fixed there: it is not prevented', () => {
    const GIANT = card('Test Shield Giant', 'Creature — Giant', 'All damage that would be dealt to you and other permanents you control is dealt to Test Shield Giant instead.', ['2', '9']);
    const WARD2 = card('Test Ward Two', 'Instant', 'Prevent all damage that would be dealt to target creature this turn.');
    const aim: Pick = (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } : undefined);
    const s0 = scenario([], { defs: [...D, GIANT, WARD2], p1: { hand: ['Test Magma Burst'] }, p2: { battlefield: ['Test Shield Giant'], hand: ['Test Ward Two'] } });
    const giant = on(s0, 'Test Shield Giant');
    let s = settle(castIt(s0, 'Test Magma Burst'), aim);
    s = pass(s);
    s = settle(castIt(s, 'Test Ward Two', 'p2'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: giant }] } : undefined));
    s = resolveAll(s, aim);
    expect(life(s, 'p2')).toBe(20);
    expect(s.objects[giant]!.damage).toBe(4);
  });
});
