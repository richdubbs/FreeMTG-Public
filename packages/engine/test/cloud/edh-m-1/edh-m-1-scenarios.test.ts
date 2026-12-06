/**
 * edh-m-1: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 601.2b, 601.2f, 118.8, 119.3   "As an additional cost to cast this spell, you may pay {1}{G} any number of times. You gain 3 life plus an additional 3 life for each additional {1}{G} you paid."
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const TEXT = 'As an additional cost to cast this spell, you may pay {1}{G} any number of times.\nYou gain 3 life plus an additional 3 life for each additional {1}{G} you paid.';
const SPELL = card('Test Feast', 'Sorcery', TEXT, undefined, '{G}');
const LANDS = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Plains'];

interface Run { s: GameState; asked: { kind: string; max?: number }[]; }

/** Cast the spell and pay the optional cost `times` times. */
function play(times: number, lands = LANDS, text = TEXT): Run {
  const spell = text === TEXT ? SPELL : card('Test Feast', 'Sorcery', text, undefined, '{G}');
  const s0 = scenario(['Forest', 'Plains'], { defs: [spell], p1: { hand: ['Test Feast'], battlefield: lands } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Feast', 'hand', 'p1') } as never);
  const asked: Run['asked'] = [];
  for (let i = 0; i < 40 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending as { kind: string; max?: number; player?: string };
    asked.push({ kind: p.kind, ...(p.max !== undefined ? { max: p.max } : {}) });
    if (p.kind === 'priority') { s = act(s, { type: 'pass', player: p.player } as never); continue; }
    if (p.kind === 'chooseNumber') { s = answer(s, { kind: 'chooseNumber', n: times } as DecisionAnswer); continue; }
    if (p.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
    throw new Error(`unexpected decision ${JSON.stringify(p).slice(0, 400)}`);
  }
  return { s, asked };
}

const tapped = (s: GameState): number => s.zones.battlefield.filter((id) => ['Forest', 'Plains'].includes(s.objects[id]!.defId) && s.objects[id]!.tapped === true).length;
const life = (s: GameState): number => s.players.find((p) => p.id === 'p1')!.life;

describe('CR 601.2b, 601.2f, 118.8, 119.3 (Taste of Paradise)', () => {
  it('is full', () => expect(full(SPELL)).toBe(true));
  it('a counted cost that is not the cost the card lets its caster pay is not automated: its payments would always be 0 (negative case)', () => {
    expect(full(card('Test Wrong', 'Sorcery', TEXT.replace('for each additional {1}{G} you paid', 'for each additional {2}{G} you paid'), undefined, '{G}'))).toBe(false);
  });
  it('no extra payment: 3 life only and only the spell\'s own {G} is paid (negative case)', () => {
    const r = play(0);
    expect(life(r.s)).toBe(23);
    expect(tapped(r.s)).toBe(1);
  });
  it('paid once: 3 plus 3 life, {1}{G} more mana', () => {
    const r = play(1);
    expect(r.asked.find((a) => a.kind === 'chooseNumber')!.max).toBe(2);
    expect(life(r.s)).toBe(26);
    expect(tapped(r.s)).toBe(3);
  });
  it('paid several times: 3 life plus 3 more for each payment', () => {
    const r = play(2);
    expect(life(r.s)).toBe(29);
    expect(tapped(r.s)).toBe(5);
  });
  it('the cost can be paid only as often as the mana allows: with six lands, never more than twice (negative case)', () => {
    expect(() => play(3)).toThrow(/from 0 to 2/);
  });
});
