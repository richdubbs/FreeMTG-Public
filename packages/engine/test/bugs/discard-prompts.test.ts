/**
 * Discard prompts and what each player is shown (CR 514.1, 701.9b, 701.20a, 702.35a, 402.2). Mind Rot: the discarding player's prompt names the spell that
 * makes them discard. Thoughtseize: the caster's prompt names the spell, the other player is only told to wait, and both logs name the discarded card.
 * Cleanup: the prompt says how many cards and the maximum hand size; Reliquary Tower asks nothing. Fiery Temper: the madness cast is offered.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const THOUGHTSEIZE = card('Thoughtseize', 'Sorcery', 'Target player reveals their hand. You choose a nonland card from it. That player discards that card. You lose 2 life.', '{0}');
const MIND_ROT = card('Mind Rot', 'Sorcery', 'Target player discards two cards.', '{0}');
const TOWER = card('Reliquary Tower', 'Land', 'You have no maximum hand size.\n{T}: Add {C}.', '');
const defs = [THOUGHTSEIZE, MIND_ROT, TOWER];

/** Casts `name` from p1's hand targeting p2 and runs until a decision other than targets, payment or priority with a spell on the stack. */
function castAt(s: GameState, name: string): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 20 && s.pending; i++) {
    const k = s.pending.kind;
    if (k === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (k === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return s;
}
const promptOf = (s: GameState): string => (s.pending as { prompt?: string } | null)?.prompt ?? '';
const firstN = (s: GameState): DecisionAnswer => {
  const d = s.pending as { options: string[]; min: number };
  return { kind: 'chooseObjects', ids: d.options.slice(0, d.min) } as DecisionAnswer;
};

describe('discard prompts name the effect and the cards', () => {
  it('Mind Rot: the discarding player is told which spell makes them discard', () => {
    let s = castAt(scenario(['Lightning Bolt', 'Grizzly Bears'], { p1: { hand: ['Mind Rot'] }, p2: { hand: ['Lightning Bolt', 'Grizzly Bears', 'Plains'] }, defs }), 'Mind Rot');
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p2', min: 2, max: 2 });
    expect(promptOf(s)).toBe('Mind Rot: choose 2 cards to discard.');
    expect((viewFor(s, 'p1').pending as { prompt: string }).prompt).toMatch(/Waiting/); // the caster never sees the options from the other hand
    s = answer(s, firstN(s));
    for (const p of ['p1', 'p2'] as const) expect(viewFor(s, p).log.some((l) => /^Mind Rot resolves: Bob discards .+, .+\.$/.test(l.text))).toBe(true);
  });

  it('Thoughtseize: the caster chooses from the revealed hand; both players read which card went', () => {
    let s = castAt(scenario(['Lightning Bolt', 'Grizzly Bears'], { p1: { hand: ['Thoughtseize'] }, p2: { hand: ['Lightning Bolt', 'Grizzly Bears', 'Plains'] }, defs }), 'Thoughtseize');
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    expect(promptOf(s)).toMatch(/^Thoughtseize: /);
    expect((s.pending as { options: string[] }).options).toHaveLength(2); // Plains is a land
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Lightning Bolt', 'hand', 'p2')] } as DecisionAnswer);
    for (const p of ['p1', 'p2'] as const) expect(viewFor(s, p).log.some((l) => l.text === 'Bob discards Lightning Bolt.')).toBe(true);
  });

  it('cleanup: how many cards, and the maximum hand size (Null Profusion: two)', () => {
    let s = scenario(['Lightning Bolt', 'Null Profusion'], { p1: { hand: Array(4).fill('Lightning Bolt'), battlefield: ['Null Profusion'] }, defs });
    for (let i = 0; i < 40 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1', min: 2, max: 2, rules: ['CR 514.1'] });
    expect(promptOf(s)).toBe('Discard 2 cards (maximum hand size is 2).');
  });

  it('cleanup with Reliquary Tower: no discard is asked', () => {
    let s = scenario(['Lightning Bolt'], { p1: { hand: Array(9).fill('Lightning Bolt'), battlefield: ['Reliquary Tower'] }, defs });
    for (let i = 0; i < 40 && s.turn.activePlayer === 'p1'; i++) {
      expect(s.pending?.kind).not.toBe('chooseObjects');
      s = pass(s);
    }
    expect(s.zones.hand.p1).toHaveLength(9);
  });

  it('Fiery Temper discarded to Mind Rot: the madness cast is offered to its owner', () => {
    let s = castAt(scenario(['Lightning Bolt', 'Fiery Temper', 'Mountain'], { p1: { hand: ['Mind Rot'] }, p2: { hand: ['Lightning Bolt', 'Fiery Temper'], battlefield: ['Mountain'] }, defs }), 'Mind Rot');
    for (let i = 0; i < 10 && s.pending?.kind !== 'yesNo'; i++) s = s.pending?.kind === 'chooseObjects' ? answer(s, firstN(s)) : pass(s);
    expect(s.pending).toMatchObject({ kind: 'yesNo', player: 'p2', prompt: 'Cast Fiery Temper for its madness cost {R}?' });
  });
});
