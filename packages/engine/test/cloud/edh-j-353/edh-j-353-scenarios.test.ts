/**
 * Round edh-j-353: the behaviour it added, played through the engine with synthetic cards (the printed wordings of the real cards), compiled by the game's default compiler.
 *
 *   CR 110.4, 205.2a, 608.2d-e,  Release (Catch // Release): "Each player sacrifices an artifact, a creature, an enchantment, a land, and a planeswalker of their choice."
 *   701.21a, 101.4               (rulings: a permanent of several types fills one place only; all the sacrifices happen at the same time)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId } from '../../../src/index';
import { act as mact, answer as manswer, find as mfind, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const bf = (s: GameState, defId: string, p?: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));

interface Asked { who: PlayerId; options: ObjectId[]; prompt: string }
function run(s0: GameState, pick: (o: ObjectId[], who: PlayerId, prompt: string) => ObjectId, asked: Asked[] = []): GameState {
  let s = s0;
  for (let i = 0; i < 200; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    const d = p as unknown as { player: PlayerId; prompt: string; options?: ObjectId[] };
    let a: DecisionAnswer;
    if (p.kind === 'chooseObjects') { asked.push({ who: d.player, options: d.options!, prompt: d.prompt }); a = { kind: 'chooseObjects', ids: [pick(d.options!, d.player, d.prompt)] }; }
    else if (p.kind === 'chooseTargets') a = { kind: 'chooseTargets', targets: [] } as DecisionAnswer;
    else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}`);
    s = manswer(s, a);
  }
  return s;
}

describe('CR 701.21a, 608.2d-e, 110.4: Release ("Each player sacrifices an artifact, a creature, an enchantment, a land, and a planeswalker of their choice.")', () => {
  const SPELL = card('Test Five Kinds', 'Instant', 'Each player sacrifices an artifact, a creature, an enchantment, a land, and a planeswalker of their choice.');
  const ART = card('Test Kind Rock', 'Artifact', '');
  const ACRE = card('Test Kind Golem', 'Artifact Creature — Golem', '', ['1', '1']);
  const CRE = card('Test Kind Bear', 'Creature — Bear', '', ['2', '2']);
  const ENCH = card('Test Kind Aura', 'Enchantment', '');
  const LAND = card('Test Kind Land', 'Land', '');
  const PW = card('Test Kind Walker', 'Planeswalker — Test', '');
  const defs = [SPELL, ART, ACRE, CRE, ENCH, LAND, PW];
  const cast = (s: GameState, pick: Parameters<typeof run>[1], asked?: Asked[]): GameState => run(mact(s, { type: 'cast', player: 'p1', card: mfind(s, 'Test Five Kinds', 'hand', 'p1') }), pick, asked);

  it('compiles full as one sacrificeChoice step of five kinds', () => {
    expect(full(SPELL)).toBe(true);
    const steps = (SPELL.faces[0]!.abilities[0] as unknown as { effect: { steps: Record<string, unknown>[] } }).effect.steps;
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ op: 'sacrificeChoice', mode: 'oneOfEach', keepTypes: ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker'] });
  });

  it('each player sacrifices one of each kind they control and nothing else; with no choice nobody is asked', () => {
    const s0 = mpScenario({ defs, zones: {
      p1: { hand: ['Test Five Kinds'], battlefield: ['Test Kind Rock', 'Test Kind Bear', 'Test Kind Aura', 'Test Kind Land', 'Test Kind Walker'] },
      p2: { battlefield: ['Test Kind Rock', 'Test Kind Rock', 'Test Kind Bear', 'Test Kind Bear', 'Test Kind Land'] },
    } });
    const asked: Asked[] = [];
    const p2Rocks = bf(s0, 'Test Kind Rock', 'p2');
    const s = cast(s0, (o) => o[0]!, asked);
    expect(bf(s, 'Test Kind Rock', 'p1')).toEqual([]);
    expect(bf(s, 'Test Kind Bear', 'p1')).toEqual([]);
    expect(bf(s, 'Test Kind Aura', 'p1')).toEqual([]);
    expect(bf(s, 'Test Kind Land', 'p1')).toEqual([]);
    expect(bf(s, 'Test Kind Walker', 'p1')).toEqual([]);
    // p2 keeps one rock and one bear (a choice of two each), loses the land
    expect(bf(s, 'Test Kind Rock', 'p2')).toHaveLength(1);
    expect(bf(s, 'Test Kind Bear', 'p2')).toHaveLength(1);
    expect(bf(s, 'Test Kind Land', 'p2')).toEqual([]);
    expect(p2Rocks).toContain(bf(s, 'Test Kind Rock', 'p2')[0]);
    expect(asked.every((a) => a.who === 'p2')).toBe(true);
    expect(asked).toHaveLength(2);
  });

  it('a permanent of two types fills one place only (the ruling): the artifact creature is the creature when it is the only creature, so the plain artifact is the artifact', () => {
    const s0 = mpScenario({ defs, zones: {
      p1: { hand: ['Test Five Kinds'], battlefield: ['Test Kind Rock', 'Test Kind Golem'] },
    } });
    const asked: Asked[] = [];
    const golem = bf(s0, 'Test Kind Golem', 'p1')[0]!;
    const rock = bf(s0, 'Test Kind Rock', 'p1')[0]!;
    // the artifact choice would offer both, but taking the golem leaves no creature for a place a rock could not fill: only the rock is offered, so no question at all
    const s = cast(s0, (o) => o[0]!, asked);
    expect(asked.filter((a) => a.who === 'p1')).toEqual([]);
    expect(s.zones.battlefield).not.toContain(golem);
    expect(s.zones.battlefield).not.toContain(rock);
  });

  it('a lone artifact creature fills the artifact place (no creature to fill, no second sacrifice) and a player with fewer kinds sacrifices only those', () => {
    const s0 = mpScenario({ defs, zones: {
      p1: { hand: ['Test Five Kinds'], battlefield: ['Test Kind Golem', 'Test Kind Land', 'Test Kind Land'] },
    } });
    const s = cast(s0, (o) => o[0]!);
    expect(bf(s, 'Test Kind Golem', 'p1')).toEqual([]);
    expect(bf(s, 'Test Kind Land', 'p1')).toHaveLength(1);
  });
});
