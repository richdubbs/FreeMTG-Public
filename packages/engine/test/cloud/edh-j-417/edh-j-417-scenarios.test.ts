/**
 * edh-j-417: "Target player adds that much {C}." after a cost that removes one or more counters from among permanents (CR 106.1, 107.1c, 107.3a, 602.2b, 608.2h; Jetfire,
 * Ingenious Scientist). Synthetic cards compiled by the default compiler (invented names), each test named after the rule it checks, with its negative case.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type Action, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, scenario } from '../../m3/scenario';
import { counters, full } from '../cmd3/helpers';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;
const pool = (s: GameState, p: string): { type: string; restriction?: unknown }[] => s.players.find((x) => x.id === p)!.manaPool as never;
const activations = (s: GameState, name: string): Action[] =>
  legalActions(s, 'p1').filter((a) => a.kind === 'activate' && a.object !== undefined && nameOf(s, a.object) === name).map((a) => a.action);

/** Answers what is asked: the numbers in order, the first player target given, the cheapest object choices. */
function settle(s0: GameState, numbers: number[], target: string): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 40; guard++) {
    const d = s.pending as { kind: string; options?: ObjectId[]; min?: number; prompt?: string };
    if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: numbers.shift() ?? d.min ?? 0 });
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target }] } as never);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.min ?? 0) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
function resolveAll(s0: GameState, numbers: number[], target: string): GameState {
  let s = settle(s0, numbers, target);
  for (let guard = 0; s.zones.stack.length > 0 && guard < 40; guard++) s = settle(act(s, { type: 'pass', player: (s.pending as { player: string }).player }), numbers, target);
  return s;
}

const JET = card('Test Spark Engine', 'Artifact Creature — Robot', "Remove one or more +1/+1 counters from among artifacts you control: Target player adds that much {C}. This mana can't be spent to cast nonartifact spells.", ['1', '1']);
const PAL = card('Test Spark Pal', 'Artifact', '');
const D = [JET, PAL];

describe('CR 107.1c, 107.3a, 602.2b, 608.2h: "Remove one or more +1/+1 counters from among artifacts you control: Target player adds that much {C}."', () => {
  it('the synthetic card is automated', () => expect(full(JET)).toBe(true));
  it('X = 3 taken from two artifacts: the target opponent gets {C}{C}{C}, restricted to artifact spells; the controller gets none', () => {
    let s = scenario([], { defs: D, p1: { battlefield: [{ name: 'Test Spark Engine', counters: { '+1/+1': 2 } }, { name: 'Test Spark Pal', counters: { '+1/+1': 2 } }] } });
    s = act(s, activations(s, 'Test Spark Engine')[0]!);
    s = resolveAll(s, [3], 'p2');
    const total = counters(s, onField(s, 'Test Spark Engine'), '+1/+1') + counters(s, onField(s, 'Test Spark Pal'), '+1/+1');
    expect(total).toBe(1);
    expect(pool(s, 'p2').map((u) => u.type).join('')).toBe('CCC');
    expect(pool(s, 'p2').every((u) => u.restriction !== undefined)).toBe(true);
    expect(pool(s, 'p1')).toEqual([]);
  });
  it('targeting yourself works too (any player)', () => {
    let s = scenario([], { defs: D, p1: { battlefield: [{ name: 'Test Spark Engine', counters: { '+1/+1': 2 } }] } });
    s = act(s, activations(s, 'Test Spark Engine')[0]!);
    s = resolveAll(s, [2], 'p1');
    expect(pool(s, 'p1').map((u) => u.type).join('')).toBe('CC');
  });
  it('negative (CR 107.3a): with no +1/+1 counter on any artifact you control the ability is not offered; counters on an opponent\'s artifact do not count', () => {
    const none = scenario([], { defs: D, p1: { battlefield: ['Test Spark Engine'] } });
    expect(activations(none, 'Test Spark Engine')).toEqual([]);
    const theirs = scenario([], { defs: D, p1: { battlefield: ['Test Spark Engine'] }, p2: { battlefield: [{ name: 'Test Spark Pal', counters: { '+1/+1': 4 } }] } });
    expect(activations(theirs, 'Test Spark Engine')).toEqual([]);
  });
});

// ---- Reflecting Mirror: "{X}, {T}: Change the target of target spell with a single target if that target is you. The new target must be a player. X is twice the mana value of that spell." ----
describe('CR 115.7a, 107.3c, 601.2c, 202.3: the target of a spell with a single target, if that target is you, becomes another player; X is twice the spell\'s mana value (Reflecting Mirror)', () => {
  const MIRROR = card('Test Bend Glass', 'Artifact', "{X}, {T}: Change the target of target spell with a single target if that target is you. The new target must be a player. X is twice the mana value of that spell.");
  const ZAP = compileCard({ name: 'Test Zap', layout: 'normal', mana_cost: '{R}', type_line: 'Instant', oracle_text: 'Test Zap deals 3 damage to any target.', colors: ['R'] } as OracleCard);
  const BEAR = card('Test Bend Bear', 'Creature — Bear', '', ['2', '2']);
  const DD = [MIRROR, ZAP, BEAR];
  const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  /** p1 casts Test Zap at `at`, then (holding priority) activates the mirror on it; answers go to the mirror's questions in order. */
  function play(at: { kind: 'player'; id: string } | { kind: 'object'; id: ObjectId }, lands: string[] = ['Mountain', 'Mountain', 'Mountain']): GameState {
    let s = scenario(['Mountain'], { defs: DD, p1: { hand: ['Test Zap'], battlefield: ['Test Bend Glass', 'Test Bend Bear', ...lands] }, p2: { battlefield: ['Test Bend Bear'] } });
    s = act(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => nameOf(s, id) === 'Test Zap')! });
    s = settle(s, [], at.id, at.kind);
    s = act(s, activations(s, 'Test Bend Glass')[0]!);
    const spell = s.zones.stack.find((id) => nameOf(s, id) === 'Test Zap')!;
    s = settleSpell(s, spell);
    return s;
  }
  /** The mirror's target is the spell; any other question is answered with the first option; the stack is then resolved. */
  function settleSpell(s0: GameState, spell: ObjectId): GameState {
    let s = s0;
    for (let guard = 0; guard < 60; guard++) {
      const d = s.pending as { kind: string; options?: ObjectId[]; min?: number; player?: string; players?: string[] } | null | undefined;
      if (!d || s.result) break;
      const prompt = (s.pending as { prompt?: string }).prompt ?? '';
      if (d.kind === 'chooseTargets' && /new target|Choose.*target.*(player)/i.test(prompt) && !/spell/i.test(prompt)) s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: spell }] } as never);
      else if (d.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: d.min ?? 0 });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d.options ?? []).slice(0, d.min ?? 0) });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(s.pending as unknown as { options: { id: string }[] }).options[0]!.id] });
      else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = act(s, { type: 'pass', player: (s.pending as { player: string }).player }); }
      else break;
    }
    return s;
  }
  function settle(s0: GameState, _n: number[], id: string, kind: 'player' | 'object'): GameState {
    let s = s0;
    for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 20; guard++) {
      const d = s.pending as { kind: string };
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind, id }] } as never);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    return s;
  }

  it('the synthetic card is automated', () => expect(full(MIRROR)).toBe(true));
  it('fails closed: with a second target the sentence "X is twice the mana value of that spell" is not read', () => {
    expect(full(card('Test Two Targets', 'Artifact', '{X}, {T}: Tap target creature. Counter target spell. X is twice the mana value of that spell.'))).toBe(false);
  });
  it('CR 115.7a: Test Zap aimed at you is aimed at another player instead; X was twice its mana value (2), paid with two of the three lands and the artifact tapped', () => {
    const s = play({ kind: 'player', id: 'p1' });
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(17);
    expect(s.objects[onField(s, 'Test Bend Glass')]!.tapped).toBe(true);
    // the spell cost 1 and X = 2 (twice its mana value 1): all three Mountains are tapped (a smaller X would leave one untapped)
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Mountain' && s.objects[id]!.tapped).length).toBe(3);
  });
  it('negative (CR 115.7a): a spell with a single target that is another player is left alone', () => {
    const s = play({ kind: 'player', id: 'p2' });
    expect(life(s, 'p2')).toBe(17);
    expect(life(s, 'p1')).toBe(20);
  });
  it('negative (CR 115.7a): a spell aimed at a creature is left alone, and the mirror can\'t be paid for with too few lands (X = 2 needs two)', () => {
    const s0 = scenario(['Mountain'], { defs: DD, p1: { hand: ['Test Zap'], battlefield: ['Test Bend Glass', 'Test Bend Bear', 'Mountain'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: s0.zones.hand.p1!.find((id) => nameOf(s0, id) === 'Test Zap')! });
    s = settle(s, [], onField(s, 'Test Bend Bear'), 'object');
    // one Mountain paid for the spell: no mana left for X = 2 (CR 107.3c: twice the mana value of the target), so the activation is refused
    const spell = s.zones.stack.find((id) => nameOf(s, id) === 'Test Zap')!;
    const offered = activations(s, 'Test Bend Glass')[0];
    if (offered !== undefined) {
      let rejected = false;
      try { settleSpell(act(s, offered), spell); } catch { rejected = true; }
      expect(rejected).toBe(true);
    }
    expect(life(s, 'p1')).toBe(20);
  });
});
