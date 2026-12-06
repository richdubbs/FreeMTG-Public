/** A-8 (CR 707.2, 708.2, 707.10): a copy of a face-down spell has the face-down spell's copiable values (a nameless 2/2), not the real card's. */
import { describe, expect, it } from 'vitest';
import { getChars, legalActions, type DecisionAnswer, type GameState } from '../../../src/index';
import { act, pass, scenario } from '../../m3/scenario';
import { drive, target } from '../cr-examples/helpers';

const LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].flatMap((b) => Array(8).fill(b) as string[]);
const game = (cards: string[], hand: string[]): GameState =>
  scenario([...cards, 'Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], { p1: { hand, battlefield: LANDS }, p2: { battlefield: LANDS } });
const take = (s: GameState, label: RegExp, answers: DecisionAnswer[] = []): GameState => {
  const la = legalActions(s, s.pending!.player).find((a) => label.test(a.label));
  if (!la) throw new Error(`no action ${label}`);
  return drive(act(s, la.action), answers);
};
const option = (...ids: string[]): DecisionAnswer => ({ kind: 'chooseOption', ids });

describe('A-8: copy of a face-down spell', () => {
  it('the copy on the stack is a nameless 2/2, and its token is too', () => {
    let s = game(['See Double', 'Exalted Angel'], ['Exalted Angel', 'See Double']);
    s = take(s, /Cast face down \(morph\)/);
    s = take(s, /^Cast See Double$/, [option('0'), target(s.zones.stack[0]!)]);
    s = pass(pass(s)); // See Double resolves, the copy is put on the stack
    const copyId = s.zones.stack.find((id) => s.objects[id]!.kind === 'spellCopy')!;
    const cc = getChars(s, copyId);
    expect([cc.name, cc.power, cc.toughness]).toEqual(['', '2', '2']);
    expect(s.objects[copyId]!.faceDown).toBe(false);
    let t = s;
    for (let i = 0; i < 6 && t.zones.stack.length > 0; i++) { t = pass(t); if (t.pending?.kind === 'priority' && t.zones.stack.length > 0) t = pass(t); }
    const tokens = t.zones.battlefield.filter((id) => t.objects[id]!.kind === 'token');
    expect(tokens).toHaveLength(1);
    const tc = getChars(t, tokens[0]!);
    expect([tc.name, tc.power, tc.toughness]).toEqual(['', '2', '2']);
    expect(t.objects[tokens[0]!]!.faceDown).toBe(false);
  });
});

describe('A-8: copy with exceptions of a face-down spell', () => {
  it('is never the real card face up (resolved by hand, fail closed)', () => {
    let s = game(['Double Major', 'Exalted Angel'], ['Exalted Angel', 'Double Major']);
    s = take(s, /Cast face down \(morph\)/);
    s = take(s, /^Cast Double Major$/, [target(s.zones.stack[0]!)]);
    s = pass(pass(s));
    const copies = s.zones.stack.filter((id) => s.objects[id]!.kind === 'spellCopy');
    for (const id of copies) expect(getChars(s, id).name).not.toBe('Exalted Angel');
    expect(s.pending?.kind === 'manualResolve' || copies.length > 0).toBe(true);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token' && getChars(s, id).name === 'Exalted Angel')).toBe(false);
  });
});
