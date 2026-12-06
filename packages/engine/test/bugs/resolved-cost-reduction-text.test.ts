/**
 * Urza, Planeswalker's +2 ("Artifact, instant, and sorcery spells you cast this turn cost {2} less to cast"), CR 611.2, 601.2f: a cost change made by an
 * ability that already resolved has no ability text of its own. The log line and the payment question name it in words, never with empty quotes.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, castAuto, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const LESSON = card('Test Lesson', 'Sorcery', 'Artifact, instant, and sorcery spells you cast this turn cost {2} less to cast.', '{0}');
const GADGET = card('Test Gadget', 'Artifact', '', '{3}');

describe('a cost reduction from an ability that resolved earlier', () => {
  it('CR 611.2, 601.2f: the log and the payment question describe it instead of showing empty text', () => {
    let s: GameState = scenario(['Island'], { p1: { hand: ['Test Lesson', 'Test Gadget'], battlefield: ['Island', 'Island', 'Island'] }, defs: [LESSON, GADGET] });
    for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = passBoth(s);
    s = passBoth(castAuto(s, 'Test Lesson'));
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gadget', 'hand', 'p1') });
    const pay = s.pending as { kind: string; costChanges?: { source: string; text: string }[] };
    expect(pay.kind).toBe('payCost');
    expect(pay.costChanges).toEqual([expect.objectContaining({ source: 'Test Lesson', text: 'a cost reduction from an effect that resolved earlier' })]);
    const line = s.log.find((l) => /The total cost of Test Gadget is changed by/.test(l.text));
    expect(line?.text).toBe('The total cost of Test Gadget is changed by Test Lesson ("a cost reduction from an effect that resolved earlier").');
  });
});
