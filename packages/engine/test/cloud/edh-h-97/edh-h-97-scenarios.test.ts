/**
 * edh-h-97 (Commander group F, big piece "the controller of the resolving spell or ability on a card-moved event"): played through the engine with synthetic cards compiled by the
 * game's default compiler (invented names and wordings, design 6.10), with the negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 608.2, 109.5, 700.4   "Whenever a spell or ability an opponent controls causes a land to be put into your graveyard from the battlefield, return that card to the battlefield." (Sacred Ground)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const yard = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const target = (id: ObjectId) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id }] as TargetChoice[] } : undefined);

describe('CR 608.2, 109.5, 700.4: "Whenever a spell or ability an opponent controls causes a land to be put into your graveyard from the battlefield, return that card to the battlefield."', () => {
  const GROUND = card('Test Ground', 'Enchantment', 'Whenever a spell or ability an opponent controls causes a land to be put into your graveyard from the battlefield, return that card to the battlefield.', undefined, '{1}{W}');
  const SMITE = card('Test Smite', 'Instant', 'Destroy target land.', undefined, '{0}');
  const QUAKE = card('Test Quake', 'Instant', 'Each player sacrifices a land.', undefined, '{0}');
  const SAC = card('Test Altar', 'Artifact', 'Sacrifice a land: You gain 1 life.', undefined, '{0}');
  const RIFT = card('Test Rift', 'Instant', 'Destroy target creature.', undefined, '{0}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
  const defs = [GROUND, SMITE, QUAKE, SAC, RIFT, BEAR];
  it('is full', () => expect(full(GROUND)).toBe(true));
  it('an opponent\'s spell destroys your land: it returns to the battlefield', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Ground', 'Plains'] }, p2: { hand: ['Test Smite'] } });
    const s1 = pass(s0);
    expect(s1.pending?.player).toBe('p2');
    const land = find(s1, 'Plains', 'battlefield', 'p1');
    const s = drive(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Smite', 'hand', 'p2') }), target(land));
    expect(field(s, 'p1')).toEqual(['Test Ground']);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && defOf(s, id) === 'Plains').length).toBe(1);
    expect(yard(s, 'p1')).toEqual([]);
  });
  it('an opponent\'s spell makes you sacrifice a land: it returns too', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Ground', 'Plains'] }, p2: { hand: ['Test Quake'], battlefield: ['Plains'] } });
    const s1 = pass(s0);
    const s = drive(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Quake', 'hand', 'p2') }));
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && defOf(s, id) === 'Plains').length).toBe(1);
    expect(yard(s, 'p2')).toEqual(['Plains', 'Test Quake'].sort());
  });
  it('your own spell destroys your land: it stays in the graveyard', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Ground', 'Plains'], hand: ['Test Smite'] } });
    const land = find(s0, 'Plains', 'battlefield', 'p1');
    const s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Smite', 'hand', 'p1') }), target(land));
    expect(yard(s, 'p1')).toContain('Plains');
    expect(s.zones.battlefield.filter((id) => defOf(s, id) === 'Plains').length).toBe(0);
  });
  it('a land you sacrifice as the cost of your own ability (a cost is no spell or ability of an opponent\'s): it stays in the graveyard', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Ground', 'Plains', 'Test Altar'] } });
    const altar = find(s0, 'Test Altar', 'battlefield', 'p1');
    const s = drive(act(s0, { type: 'activate', player: 'p1', source: altar, ability: activatedAbilities(s0, s0.objects[altar]!)[0]!.key }));
    expect(yard(s, 'p1')).toContain('Plains');
  });
  it('a land sacrificed as the cost of your own MANA ability while an opponent\'s spell resolves (paying "unless its controller pays {2}") is no cause of theirs: it stays in the graveyard (review)', () => {
    const VEIN = card('Test Vein', 'Land', '{T}, Sacrifice this land: Add {C}{C}.', undefined, '{0}');
    const SPARK = card('Test Spark', 'Instant', 'You gain 1 life.', undefined, '{0}');
    const MISSTEP = card('Test Missteps', 'Instant', 'Counter target spell unless its controller pays {2}.', undefined, '{0}');
    expect(full(MISSTEP) && full(VEIN)).toBe(true);
    const s0 = scenario([], { defs: [...defs, VEIN, SPARK, MISSTEP], p1: { battlefield: ['Test Ground', 'Test Vein'], hand: ['Test Spark'] }, p2: { hand: ['Test Missteps'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Spark', 'hand', 'p1') });
    while (s.pending?.player !== 'p2' || s.pending.kind !== 'priority') s = s.pending?.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : pass(s);
    s = drive(act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Missteps', 'hand', 'p2') }), target(find(s, 'Test Spark', 'stack')));
    expect(yard(s, 'p1')).toContain('Test Vein');
    expect(field(s, 'p1')).not.toContain('Test Vein');
  });
  it('an opponent\'s spell destroys a creature, not a land: nothing returns; an opponent\'s land destroyed by an opponent of theirs is not yours', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Ground', 'Test Bear'] }, p2: { hand: ['Test Rift'] } });
    const s1 = pass(s0);
    const bear = find(s1, 'Test Bear', 'battlefield', 'p1');
    const s = drive(act(s1, { type: 'cast', player: 'p2', card: find(s1, 'Test Rift', 'hand', 'p2') }), target(bear));
    expect(yard(s, 'p1')).toEqual(['Test Bear']);
    const t0 = scenario([], { defs, p1: { battlefield: ['Test Ground'], hand: ['Test Smite'] }, p2: { battlefield: ['Plains'] } });
    const theirs = find(t0, 'Plains', 'battlefield', 'p2');
    const t = drive(act(t0, { type: 'cast', player: 'p1', card: find(t0, 'Test Smite', 'hand', 'p1') }), target(theirs));
    expect(yard(t, 'p2')).toContain('Plains');
  });
});
