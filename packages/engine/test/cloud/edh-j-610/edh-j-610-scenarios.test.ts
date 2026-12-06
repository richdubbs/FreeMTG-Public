/**
 * Round edh-j-610: the behaviour it added, played through the engine with synthetic cards (the printed wording of the real card), compiled by the game's default compiler.
 *
 *   CR 110.4, 205.2a, 608.2d-e,  Rite of Ruin: "Choose an order for artifacts, creatures, and lands. Each player sacrifices one permanent of their choice of the first type,
 *   701.21a, 101.4               sacrifices two of their choice of the second type, then sacrifices three of their choice of the third type." (cites from memory, unverified)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));

interface Asked { who: PlayerId; kind: string; prompt: string; options: string[] }
/** `order` is the order the caster picks (type indexes 0 artifact, 1 creature, 2 land); every other choice takes the first options. */
function run(s0: GameState, order: number[], asked: Asked[] = []): GameState {
  let s = s0;
  const left = [0, 1, 2];
  for (let i = 0; i < 200; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    const d = p as unknown as { player: PlayerId; prompt: string; options?: ({ id: string } | ObjectId)[]; min?: number };
    let a: DecisionAnswer;
    if (p.kind === 'chooseOption') {
      const ids = (d.options as { id: string }[]).map((o) => o.id);
      asked.push({ who: d.player, kind: p.kind, prompt: d.prompt, options: ids });
      const want = order[3 - left.length]!;
      left.splice(left.indexOf(want), 1);
      a = { kind: 'chooseOption', ids: [String(want)] };
    } else if (p.kind === 'chooseObjects') {
      const opts = d.options as ObjectId[];
      asked.push({ who: d.player, kind: p.kind, prompt: d.prompt, options: opts });
      a = { kind: 'chooseObjects', ids: opts.slice(0, d.min ?? 1) };
    } else if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: [] } as DecisionAnswer;
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}`);
    s = manswer(s, a);
  }
  return s;
}

describe('CR 701.21a, 608.2d-e, 110.4: Ruin ("Choose an order for artifacts, creatures, and lands. Each player sacrifices one, two and three of them in that order.")', () => {
  const TEXT = 'Choose an order for artifacts, creatures, and lands. Each player sacrifices one permanent of their choice of the first type, sacrifices two of their choice of the second type, then sacrifices three of their choice of the third type.';
  const SPELL = card('Test Order Ruin', 'Sorcery', TEXT);
  const ART = card('Test Ruin Rock', 'Artifact', '');
  const ACRE = card('Test Ruin Golem', 'Artifact Creature — Golem', '', ['1', '1']);
  const CRE = card('Test Ruin Bear', 'Creature — Bear', '', ['2', '2']);
  const LAND = card('Test Ruin Land', 'Land', '');
  const ENCH = card('Test Ruin Aura', 'Enchantment', '');
  const defs = [SPELL, ART, ACRE, CRE, LAND, ENCH];
  const many = (n: number, name: string): string[] => Array.from({ length: n }, () => name);
  const cast = (s: GameState, order: number[], asked?: Asked[]): GameState => run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Order Ruin', 'hand', 'p1') }), order, asked);

  it('compiles full as one sacrificeChoice step in the ordered mode', () => {
    expect(full(SPELL)).toBe(true);
    const steps = (SPELL.faces[0]!.abilities[0] as unknown as { effect: { steps: Record<string, unknown>[] } }).effect.steps;
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ op: 'sacrificeChoice', mode: 'orderedCounts', keepTypes: ['Artifact', 'Creature', 'Land'], typeCounts: [1, 2, 3] });
  });

  it('the caster\'s order decides the numbers: lands first, then creatures, then artifacts sacrifices one land, two creatures and three artifacts of each player', () => {
    const own = [...many(4, 'Test Ruin Rock'), ...many(3, 'Test Ruin Bear'), ...many(2, 'Test Ruin Land')];
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Order Ruin'], battlefield: own }, p2: { battlefield: [...many(5, 'Test Ruin Rock'), ...many(2, 'Test Ruin Bear'), ...many(3, 'Test Ruin Land'), 'Test Ruin Aura'] } } });
    const asked: Asked[] = [];
    const s = cast(s0, [2, 1, 0], asked);
    expect(asked.filter((a) => a.kind === 'chooseOption').map((a) => a.options)).toEqual([['0', '1', '2'], ['0', '1']]); // the third place is the only type left: no question
    for (const p of ['p1', 'p2'] as PlayerId[]) {
      const n = p === 'p1' ? [4, 3, 2] : [5, 2, 3];
      expect([bf(s, 'Test Ruin Rock', p).length, bf(s, 'Test Ruin Bear', p).length, bf(s, 'Test Ruin Land', p).length]).toEqual([n[0]! - 3, Math.max(0, n[1]! - 2), n[2]! - 1]);
    }
    expect(bf(s, 'Test Ruin Aura', 'p2')).toHaveLength(1); // other permanents are never sacrificed
  });

  it('the other order: artifacts first sacrifices one artifact, two creatures and three lands; a player with fewer permanents of a type loses all of them and is not asked', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Order Ruin'], battlefield: [...many(2, 'Test Ruin Rock'), 'Test Ruin Bear', ...many(5, 'Test Ruin Land')] }, p2: { battlefield: ['Test Ruin Rock'] } } });
    const asked: Asked[] = [];
    const s = cast(s0, [0, 1, 2], asked);
    expect(bf(s, 'Test Ruin Rock', 'p1')).toHaveLength(1);
    expect(bf(s, 'Test Ruin Bear', 'p1')).toEqual([]);
    expect(bf(s, 'Test Ruin Land', 'p1')).toHaveLength(2);
    expect(bf(s, 'Test Ruin Rock', 'p2')).toEqual([]);
    expect(asked.filter((a) => a.kind === 'chooseObjects' && a.who === 'p2')).toEqual([]);
    expect(asked.filter((a) => a.kind === 'chooseObjects' && a.who === 'p1').map((a) => a.options.length)).toEqual([2, 5]); // the rocks (one of two), the lands (three of five); the lone bear needs no choice
  });

  it('a permanent sacrificed for the first type is gone for the next: an artifact creature sacrificed as the artifact is not a creature to sacrifice again', () => {
    const s0 = mpScenario({ defs, zones: { p1: { hand: ['Test Order Ruin'], battlefield: ['Test Ruin Golem', 'Test Ruin Bear', 'Test Ruin Bear'] } } });
    const golem = bf(s0, 'Test Ruin Golem', 'p1')[0]!;
    const s = cast(s0, [0, 1, 2]);
    expect(s.zones.battlefield).not.toContain(golem); // the only artifact
    expect(bf(s, 'Test Ruin Bear', 'p1')).toEqual([]); // and the two creatures are the other two bears
  });
});
