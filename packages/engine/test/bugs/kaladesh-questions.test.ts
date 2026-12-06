/**
 * Kaladesh questions in the card's words (CR 608.2d, 702.123a, 107.14):
 * - Fabricate (Glint-Sleeve Artisan, "Fabricate 1"): the yes/no question also says what "No" does ("If you don't, create a 1/1 colorless Servo artifact creature
 *   token."), and a count of one reads "a +1/+1 counter", not "1 +1/+1 counters".
 * - Harnessed Lightning ("then you may pay any amount of {E}. Harnessed Lightning deals that much damage to that creature."): the number question asks how much
 *   energy, says what it does, and the log says "pays 2 energy".
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, battlefieldNames, castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; keywords?: string[] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: o.keywords ?? [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const ARTISAN = card('Glint-Sleeve Artisan', 'Creature — Dwarf Artificer', 'Fabricate 1 (When this creature enters, put a +1/+1 counter on it or create a 1/1 colorless Servo artifact creature token.)', { pt: ['2', '2'], keywords: ['Fabricate'] });
const LIGHTNING = card('Harnessed Lightning', 'Instant', 'Choose target creature. You get {E}{E}{E} (three energy counters), then you may pay any amount of {E}. Harnessed Lightning deals that much damage to that creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });

/** Pass until a question that is not a priority comes up (or the stack is empty). */
function untilAsked(s: GameState): GameState {
  for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('Kaladesh questions say what each answer does', () => {
  it('CR 702.123a: fabricate 1 asks about "a +1/+1 counter" and says that No creates a Servo', () => {
    let s = scenario([], { p1: { hand: ['Glint-Sleeve Artisan'] }, defs: [ARTISAN] });
    s = untilAsked(castAuto(s, 'Glint-Sleeve Artisan'));
    expect(s.pending?.kind).toBe('yesNo');
    const prompt = (s.pending as { prompt: string }).prompt;
    expect(prompt).toContain('you may put a +1/+1 counter on it.');
    expect(prompt).toContain("(If you don't, create a 1/1 colorless Servo artifact creature token.)");
    s = untilAsked(answer(s, { kind: 'yesNo', yes: false }));
    expect(battlefieldNames(s, 'p1')).toContain('Glint-Sleeve Artisan');
    expect(battlefieldNames(s, 'p1').some((n) => /Servo/.test(n))).toBe(true);
  });

  it('CR 107.14, 608.2d: Harnessed Lightning asks how much energy and what it does; the log says the amount', () => {
    let s = scenario([], { p1: { hand: ['Harnessed Lightning'] }, p2: { battlefield: ['Test Bear'] }, defs: [LIGHTNING, BEAR] });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = untilAsked(castAuto(s, 'Harnessed Lightning', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] }] }));
    expect(s.pending?.kind).toBe('chooseNumber');
    const prompt = (s.pending as { prompt: string }).prompt;
    expect(prompt).toBe('Harnessed Lightning: how much energy do you pay? (0 to 3) Harnessed Lightning deals that much damage to that creature.');
    s = untilAsked(answer(s, { kind: 'chooseNumber', n: 2 }));
    expect(s.log.some((l) => / pays 2 energy\.$/.test(l.text))).toBe(true);
    expect(s.log.some((l) => /pays 1 energy 2 times/.test(l.text))).toBe(false);
    expect(battlefieldNames(s, 'p2')).not.toContain('Test Bear');
    expect(s.players.find((p) => p.id === 'p1')!.counters.energy).toBe(1);
  });
});
