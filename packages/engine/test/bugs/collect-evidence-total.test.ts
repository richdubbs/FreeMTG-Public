/**
 * Evidence Examiner (CR 701.59a, 608.2d): "At the beginning of combat on your turn, you may collect evidence 4." The question that picks the cards carries each
 * card's mana value and the total it must reach, as the collect evidence cost does: the screen shows the values and the running total, and an answer short
 * of 4 is refused instead of asking again card by card.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, Decision, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, reject, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const EXAMINER = card('Evidence Examiner', 'Creature — Merfolk Detective', 'At the beginning of combat on your turn, you may collect evidence 4. (Exile cards with total mana value 4 or greater from your graveyard.)\nWhenever you collect evidence, investigate. (Create a Clue token. It\'s an artifact with "{2}, Sacrifice this token: Draw a card.")', { pt: ['2', '2'], cost: '{G}{U}' });
const MASK = card('Behind the Mask', 'Instant', 'As an additional cost to cast this spell, you may collect evidence 6. (Exile cards with total mana value 6 or greater from your graveyard.)\nUntil end of turn, target artifact or creature becomes an artifact creature with base power and toughness 4/3. If evidence was collected, it has base power and toughness 1/1 until end of turn instead.', { cost: '{U}' });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{1}{G}' });
const TWO = card('Test Two', 'Sorcery', 'You gain 1 life.', { cost: '{1}{G}' });
const FOUR = card('Test Four', 'Sorcery', 'You gain 1 life.', { cost: '{3}{G}' });

function toEvidenceQuestion(): GameState {
  let s: GameState = scenario([], { p1: { battlefield: ['Evidence Examiner'], graveyard: ['Test Two', 'Test Four'] }, defs: [EXAMINER, TWO, FOUR] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'yesNo'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('yesNo');
  return answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
}

describe('Evidence Examiner: collect evidence 4 as an effect shows mana values and the total', () => {
  it('CR 701.59a: the question carries each card\'s mana value and the total of 4 or more', () => {
    const s = toEvidenceQuestion();
    const d = s.pending as Extract<Decision, { kind: 'chooseObjects' }>;
    expect(d.kind).toBe('chooseObjects');
    const two = find(s, 'Test Two', 'graveyard', 'p1');
    const four = find(s, 'Test Four', 'graveyard', 'p1');
    expect(d.limit).toEqual({ stat: 'manaValue', op: '>=', value: 4, values: { [two]: 2, [four]: 4 } });
  });
  it('CR 701.59a: a total short of 4 is refused; a card of mana value 4 alone is enough, and the Clue follows', () => {
    let s = toEvidenceQuestion();
    const two = find(s, 'Test Two', 'graveyard', 'p1');
    const four = find(s, 'Test Four', 'graveyard', 'p1');
    expect(reject(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'chooseObjects', ids: [two] } } as never).message).toMatch(/total mana value must be >= 4/);
    s = answer(s, { kind: 'chooseObjects', ids: [four] } as DecisionAnswer);
    expect(s.log.some((l) => /collects evidence 4, exiling Test Four \(total mana value 4\)\./.test(l.text))).toBe(true);
    expect(s.zones.graveyard.p1).toEqual([two]);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId.startsWith('token:Clue'))).toBe(true);
  });
  it('CR 601.2b: the cast line names the optional collect evidence cost in words, not an internal name', () => {
    let s: GameState = scenario(['Island'], { p1: { hand: ['Behind the Mask'], battlefield: ['Island', 'Test Bear'], graveyard: ['Test Four', 'Test Two'] }, defs: [MASK, BEAR, TWO, FOUR] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Behind the Mask', 'hand', 'p1') });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Test Bear', 'battlefield', 'p1') }] } as DecisionAnswer);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [...d.options] } as DecisionAnswer);
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
      else throw new Error(`unexpected ${d.kind}`);
    }
    const line = s.log.find((l) => /casts Behind the Mask/.test(l.text))?.text ?? '';
    expect(line).toMatch(/casts Behind the Mask \(collect evidence 6\) targeting Test Bear\./);
    expect(line).not.toMatch(/collectEvidence/);
  });
});
