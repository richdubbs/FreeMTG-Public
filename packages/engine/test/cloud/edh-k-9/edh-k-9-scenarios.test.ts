/**
 * Commander worker edh-k-9: the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
 * compiled by the game's default compiler, each with its negative case. CR cites are from the text of 2026-09-25 where marked "checked", otherwise from memory (unverified).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type Color, type GameState, type ObjectId, type TargetChoice } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, legal, pass, scenario } from '../../m3/scenario';
import { activate } from '../../m5/cr-examples/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; cost?: string; colors?: Color[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const automated = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const chars = (s: GameState, id: ObjectId) => getChars(s, id);

interface Picks { x?: number[]; yes?: boolean; targets?: TargetChoice[][]; options?: string[][]; objects?: ObjectId[][] }
/** Answer every decision until a player has priority: yes/no by `yes`, targets and options in order, mana automatically. */
function drive(s0: GameState, o: Picks = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  const oq = [...(o.options ?? [])];
  const cq = [...(o.objects ?? [])];
  const xq = [...(o.x ?? [])];
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending as unknown as { kind: string; options?: (ObjectId | { id: string })[]; min?: number; max?: number; items?: { id: string }[] };
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: cq.shift() ?? (p.options as ObjectId[]).slice(0, Math.max(p.min ?? 0, 1)).slice(0, p.max) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: oq.shift() ?? (p.options as { id: string }[]).slice(0, p.min ?? 1).map((x) => x.id) } as never);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((i) => i.id) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: tq.shift() ?? [] });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: xq.shift() ?? p.min ?? 0 } as never);
    else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Picks = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
function castAndResolve(s0: GameState, name: string, o: Picks = {}, mana: string[] = ['C', 'C', 'C']): GameState {
  for (const m of mana) s0.players[0]!.manaPool.push({ type: m } as never);
  return resolveAll(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') }), o);
}
const onBf = (s: GameState, name: string, controller: 'p1' | 'p2'): ObjectId[] =>
  s.zones.battlefield.filter((id) => s.objects[id]!.controller === controller && chars(s, id).name === name);
const target = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const pt = (s: GameState, id: ObjectId): [number, number] => [Number(chars(s, id).power), Number(chars(s, id).toughness)];
const hasKeyword = (s: GameState, id: ObjectId, k: string): boolean => chars(s, id).keywords.some((x) => x.keyword === k);


const lands = (n: number): string[] => Array(n).fill('Mountain') as string[];
const p2 = { kind: 'player', id: 'p2' } as TargetChoice;



describe('CR 608.2c, 608.2d, 122.1 (unverified): "For each creature, choose a counter on it. You may put an additional counter of that kind on that permanent."', () => {
  const SPELL = card('Test Census', 'Sorcery', 'For each creature, choose a counter on it. You may put an additional counter of that kind on that permanent.', { cost: '{0}' });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
  const defs = [SPELL, BEAR];
  const counters = (s: GameState, who: 'p1' | 'p2', n = 'Test Bear'): Record<string, number>[] =>
    s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]!.name === n).map((id) => ({ ...(s.objects[id]!.counters ?? {}) }));
  const start = (): GameState => {
    const s = scenario(['Mountain'], { p1: { hand: ['Test Census'], battlefield: ['Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs });
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Test Bear');
    s.objects[mine[0]!]!.counters = { '+1/+1': 1 };
    const theirs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.defs[s.objects[id]!.defId]!.name === 'Test Bear');
    s.objects[theirs[0]!]!.counters = { shield: 1 };
    return s;
  };
  it('is automated', () => expect(automated(SPELL)).toBe(true));
  it('each creature with a counter may get another of the kind chosen (opponent\'s too); one with none gets nothing, not a leftover kind', () => {
    const s = castAndResolve(start(), 'Test Census', { yes: true }, []);
    expect(counters(s, 'p1').filter((c) => Object.keys(c).length === 0)).toHaveLength(1); // the creature without counters stays bare
    expect(counters(s, 'p1').find((c) => c['+1/+1'] !== undefined)).toEqual({ '+1/+1': 2 });
    expect(counters(s, 'p2')[0]).toEqual({ shield: 2 });
  });
  it('NEGATIVE: only permanents: a card with a counter in a graveyard is not touched', () => {
    const NP = card('Test Census Two', 'Sorcery', 'For each non-Saga permanent, choose a counter on it. You may put an additional counter of that kind on that permanent.', { cost: '{0}' });
    const s0 = scenario(['Mountain'], { p1: { hand: ['Test Census Two'], graveyard: ['Test Bear'] }, defs: [...defs, NP] });
    s0.objects[find(s0, 'Test Bear', 'graveyard', 'p1')]!.counters = { shield: 1 };
    const s = castAndResolve(s0, 'Test Census Two', { yes: true }, []);
    expect(s.objects[find(s, 'Test Bear', 'graveyard', 'p1')]!.counters).toEqual({ shield: 1 });
  });
  it('asks the "may" only for a creature that has a counter (none on it: nothing to put, no question)', () => {
    let s = act(start(), { type: 'cast', player: 'p1', card: find(start(), 'Test Census', 'hand', 'p1') });
    let asked = 0;
    for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
      if (s.pending?.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes: true }); } else if (s.pending?.kind === 'priority') s = pass(s);
      else if (s.pending?.kind === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((i) => i.id) });
      else throw new Error(`unexpected decision ${JSON.stringify(s.pending)}`);
    }
    expect(asked).toBe(2);
    expect(counters(s, 'p1').filter((c) => Object.keys(c).length === 0)).toHaveLength(1);
  });
  it('NEGATIVE: declining the "may" adds nothing', () => {
    const s = castAndResolve(start(), 'Test Census', { yes: false }, []);
    expect(counters(s, 'p1').find((c) => c['+1/+1'] !== undefined)).toEqual({ '+1/+1': 1 });
    expect(counters(s, 'p2')[0]).toEqual({ shield: 1 });
  });
});

describe('CR 122.1, 614.1c, 614.12 (unverified): "For each kind of counter on ~, each other Dinosaur you control enters with a counter of that kind on it."', () => {
  const LEAD = card('Test Lead', 'Creature — Dinosaur', 'For each kind of counter on ~, each other Dinosaur you control enters with a counter of that kind on it.', { pt: ['3', '3'], cost: '{0}' });
  const DINO = card('Test Dino', 'Creature — Dinosaur', '', { pt: ['1', '1'], cost: '{0}' });
  const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{0}' });
  const defs = [LEAD, DINO, BEAR];
  const bf = (s: GameState, who: 'p1' | 'p2', n: string): Record<string, number>[] =>
    s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]!.name === n).map((id) => ({ ...(s.objects[id]!.counters ?? {}) }));
  const setup = (leadCounters: Record<string, number>): GameState => {
    const s = scenario(['Mountain'], { p1: { hand: ['Test Dino', 'Test Bear'], battlefield: ['Test Lead'] }, p2: { hand: ['Test Dino'] }, defs });
    s.objects[find(s, 'Test Lead', 'battlefield', 'p1')]!.counters = { ...leadCounters };
    return s;
  };
  it('is automated', () => expect(automated(LEAD)).toBe(true));
  it('another Dinosaur enters with one counter of each kind ~ has (not as many as it has)', () => {
    const s = castAndResolve(setup({ '+1/+1': 2, shield: 1 }), 'Test Dino', {}, []);
    expect(bf(s, 'p1', 'Test Dino')).toEqual([{ '+1/+1': 1, shield: 1 }]);
  });
  it('NEGATIVE: a non-Dinosaur enters with none', () => {
    const s = castAndResolve(setup({ '+1/+1': 2 }), 'Test Bear', {}, []);
    expect(bf(s, 'p1', 'Test Bear')).toEqual([{}]);
  });
  it('NEGATIVE: with no counters on ~ nothing is added', () => {
    const s = castAndResolve(setup({}), 'Test Dino', {}, []);
    expect(bf(s, 'p1', 'Test Dino')).toEqual([{}]);
  });
  it("the replacement only covers Dinosaurs its controller controls (the filter says so)", () => {
    expect(JSON.stringify(LEAD.faces[0]!.abilities)).toContain('"controller":"you"');
  });
});
