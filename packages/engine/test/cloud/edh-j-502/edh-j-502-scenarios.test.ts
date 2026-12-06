/**
 * edh-j-502: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 601.2b, 601.2c, 118.8, 115.3, 701.8a   "As an additional cost to cast this spell, you may pay {1}{R} and/or {1}{G} any number of times. Destroy target artifact. For each additional {1}{R} you paid,
 *   destroy another target artifact. For each additional {1}{G} you paid, destroy another target artifact, and you gain 1 life." (Primitive Justice)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const TEXT = 'As an additional cost to cast this spell, you may pay {1}{R} and/or {1}{G} any number of times.\nDestroy target artifact. For each additional {1}{R} you paid, destroy another target artifact. For each additional {1}{G} you paid, destroy another target artifact, and you gain 1 life.';
const SPELL = card('Test Justice', 'Sorcery', TEXT, undefined, '{W}');
const GEM = card('Test Gem', 'Artifact', '', undefined, '{1}');
const LANDS = ['Mountain', 'Mountain', 'Mountain', 'Forest', 'Forest', 'Forest', 'Plains'];

interface Run { s: GameState; asked: { kind: string; max?: number }[]; taken: string[][]; }

/** Cast the spell with `red` payments of the first cost and `green` of the second; every target question picks the first candidates. */
function play(red: number, green: number, gems = 5, lands = LANDS): Run {
  const s0 = scenario(['Mountain', 'Forest'], { defs: [SPELL, GEM], p1: { hand: ['Test Justice'], battlefield: lands }, p2: { battlefield: Array<string>(gems).fill('Test Gem') } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Justice', 'hand', 'p1') } as never);
  const asked: Run['asked'] = [];
  const taken: string[][] = [];
  let numbers = [red, green];
  for (let i = 0; i < 80 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending as { kind: string; max?: number; min?: number; player?: string; candidates?: unknown };
    asked.push({ kind: p.kind, ...(p.max !== undefined ? { max: p.max } : {}) });
    if (p.kind === 'priority') { s = act(s, { type: 'pass', player: p.player } as never); continue; }
    if (p.kind === 'chooseNumber') { const n = numbers.shift() ?? 0; s = answer(s, { kind: 'chooseNumber', n } as DecisionAnswer); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    if (p.kind === 'chooseTargets') {
      const q = p as unknown as { objects: string[]; min: number; targetText: string };
      taken.push(q.objects.slice(0, q.min));
      s = answer(s, { kind: 'chooseTargets', targets: q.objects.slice(0, q.min).map((id) => ({ kind: 'object', id })) } as DecisionAnswer);
      continue;
    }
    throw new Error(`unexpected decision ${JSON.stringify(p).slice(0, 400)}`);
  }
  return { s, asked, taken };
}

const gems = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Gem').length;
const tapped = (s: GameState): number => s.zones.battlefield.filter((id) => ['Mountain', 'Forest', 'Plains'].includes(s.objects[id]!.defId) && s.objects[id]!.tapped === true).length;
const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;

describe('CR 601.2b, 601.2c, 118.8 (Primitive Justice)', () => {
  it('is full', () => expect(full(SPELL)).toBe(true));
  it('a counted cost that is not one the card lets its caster pay is not automated: its payments would always be 0 (negative case)', () => {
    const wrong = card('Test Wrong', 'Sorcery', TEXT.replace('For each additional {1}{R} you paid', 'For each additional {2}{R} you paid'), undefined, '{W}');
    expect(full(wrong)).toBe(false);
  });
  it('no extra payment: only the one target artifact is destroyed, no life is gained, and only {W} is paid (negative case)', () => {
    const r = play(0, 0);
    expect(r.taken.length).toBe(1);
    expect(gems(r.s)).toBe(4);
    expect(life(r.s)).toBe(20);
    expect(tapped(r.s)).toBe(1);
  });
  it('the first cost paid once: another target artifact (two in all), {1}{R} more mana, no life', () => {
    const r = play(1, 0);
    expect(r.asked.filter((a) => a.kind === 'chooseNumber').map((a) => a.max)).toEqual([3, 2]);
    expect(r.taken.length).toBe(2);
    expect(new Set(r.taken.flat()).size).toBe(2); // "another": distinct targets (CR 115.3)
    expect(gems(r.s)).toBe(3);
    expect(life(r.s)).toBe(20);
    expect(tapped(r.s)).toBe(3);
  });
  it('the second cost paid once: two artifacts destroyed and 1 life gained (the life is for the second cost only)', () => {
    const r = play(0, 1);
    expect(gems(r.s)).toBe(3);
    expect(life(r.s)).toBe(21);
  });
  it('both costs paid several times: one more target for each payment, 1 life for each payment of the second cost', () => {
    const r = play(2, 1);
    expect(r.taken.flat().length).toBe(4);
    expect(new Set(r.taken.flat()).size).toBe(4);
    expect(gems(r.s)).toBe(1);
    expect(life(r.s)).toBe(21);
    expect(tapped(r.s)).toBe(1 + 2 * 3); // {W}, then three payments of two mana
    const g = play(0, 2);
    expect(gems(g.s)).toBe(2);
    expect(life(g.s)).toBe(22);
  });
  it('a payment is offered only while there is another artifact to target: with two artifacts one payment is possible, never two (negative case)', () => {
    const two = play(1, 0, 2);
    expect(gems(two.s)).toBe(0);
    const one = play(1, 1, 1);
    expect(one.asked.filter((a) => a.kind === 'chooseNumber')).toEqual([]);
    expect(gems(one.s)).toBe(0);
    expect(life(one.s)).toBe(20);
  });
  it('a payment can not be larger than the mana left allows: with the seven lands the first cost is offered up to 3 times', () => {
    const r = play(3, 0, 8);
    expect(r.asked.find((a) => a.kind === 'chooseNumber')!.max).toBe(3);
    expect(gems(r.s)).toBe(4);
  });
});
