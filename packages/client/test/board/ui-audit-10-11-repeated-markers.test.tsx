/**
 * The same lasting effect from the same source on one permanent several times reads as one line (board/lasting.ts, CR 611.2): Zealous Conscripts copied
 * again and again by Kiki-Jiki, each copy's "gain control of target permanent until end of turn" aimed at Kiki-Jiki, showed "Control changed until end of
 * turn (Zealous Conscripts)" once per copy.
 */
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Steal', 'Instant', 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function cast(s: GameState, target: ObjectId): GameState {
  s = act(s, legal(s, 'p1').find((a) => a.label.includes('Test Steal'))!.action);
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('repeated lasting effects on one permanent', () => {
  it('CR 611.2: three "gain control until end of turn" from the same source read as one line', () => {
    let s = scenario([], { p1: { hand: ['Test Steal', 'Test Steal', 'Test Steal'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    for (let n = 0; n < 3; n++) s = cast(s, bear);
    const v = viewFor(s, 'p1');
    const lines = lastingMarkers(v, v.objects[bear]!).map((m) => m.text);
    expect(lines.filter((t) => t === 'Control changed until end of turn (Test Steal)')).toHaveLength(1);
  });
});
