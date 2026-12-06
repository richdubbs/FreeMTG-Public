/**
 * Commander worker edh-k-33: the round's readings played through the engine with synthetic cards (invented names and wordings, design 6.10),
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

const ADV = card('Test Adversary', 'Creature — Devil', 'Haste\nWhen this creature enters, you may pay {2}{R} any number of times. When you pay this cost one or more times, put that many +1/+1 counters on this creature, then exile up to that many target instant and/or sorcery cards with mana value 3 or less from your graveyard and copy them. You may cast any number of the copies without paying their mana costs.', { pt: ['2', '2'], cost: '{0}' });
const GAIN = card('Test Gain', 'Instant', 'You gain 2 life.', { cost: '{1}' });
const DRAW = card('Test Study', 'Sorcery', 'You gain 3 life.', { cost: '{2}' });
const BIG = card('Test Big', 'Sorcery', 'You gain 5 life.', { cost: '{4}' });
const CREAT = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const DEFS = [ADV, GAIN, DRAW, BIG, CREAT];

describe('CR 118.12, 603.12, 707.12 (unverified): "you may pay {2}{R} any number of times. When you pay this cost one or more times, put that many +1/+1 counters ..., then exile up to that many target instant and/or sorcery cards with mana value 3 or less from your graveyard and copy them. You may cast any number of the copies without paying their mana costs."', () => {
  const start = (): GameState => scenario(['Mountain'], { p1: { hand: ['Test Adversary'], battlefield: [...lands(6)], graveyard: ['Test Gain', 'Test Study', 'Test Big', 'Test Bear'] }, defs: DEFS });
  const life = (s: GameState): number => s.players[0]!.life;
  it('is automated', () => expect(automated(ADV)).toBe(true));
  it('pays twice: two counters, up to two targets exiled, each copy may be cast free (the originals are exiled, the copies are cast)', () => {
    const s0 = start();
    const before = life(s0);
    const gy = (s: GameState): ObjectId[] => s.zones.graveyard.p1!;
    const ids = ['Test Gain', 'Test Study'].map((n) => find(s0, n, 'graveyard', 'p1'));
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Adversary', 'hand', 'p1') });
    s = resolveAll(s, { x: [2], targets: [[target(ids[0]!), target(ids[1]!)]], yes: true });
    const adv = onBf(s, 'Test Adversary', 'p1')[0]!;
    expect(s.objects[adv]!.counters['+1/+1']).toBe(2);
    expect(s.zones.exile.filter((id) => ['Test Gain', 'Test Study'].includes(chars(s, id).name))).toHaveLength(2);
    expect(gy(s).map((id) => chars(s, id).name)).toContain('Test Big');
    expect(life(s) - before).toBe(5); // both copies cast for free: 2 + 3
  });
  it('pays once: one counter and at most one target; paying zero times does nothing', () => {
    const s0 = start();
    const a = find(s0, 'Test Gain', 'graveyard', 'p1');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Adversary', 'hand', 'p1') });
    s = resolveAll(s, { x: [1], targets: [[target(a)]], yes: true });
    expect(s.objects[onBf(s, 'Test Adversary', 'p1')[0]!]!.counters['+1/+1']).toBe(1);
    expect(s.zones.exile.filter((id) => chars(s, id).name === 'Test Gain')).toHaveLength(1);
    expect(s.zones.graveyard.p1!.map((id) => chars(s, id).name)).toContain('Test Study');
    const z = resolveAll(act(start(), { type: 'cast', player: 'p1', card: find(start(), 'Test Adversary', 'hand', 'p1') }), { x: [0], yes: true });
    expect(onBf(z, 'Test Adversary', 'p1')).toHaveLength(1);
    expect(z.zones.exile.filter((id) => chars(z, id).name === 'Test Gain')).toHaveLength(0);
  });
  it('a copy may be left uncast (the player declines)', () => {
    const s0 = start();
    const a = find(s0, 'Test Gain', 'graveyard', 'p1');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Adversary', 'hand', 'p1') });
    const before = life(s0);
    s = resolveAll(s, { x: [1], targets: [[target(a)]], yes: false });
    expect(life(s)).toBe(before);
  });
});
