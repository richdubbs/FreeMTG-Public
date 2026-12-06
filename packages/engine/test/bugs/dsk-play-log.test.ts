/**
 * Duskmourn log lines a player reads. "Manifest dread X times" (CR 701.62b) says how many times, so Valgavoth's Onslaught for X = 0 does not read as if a card
 * was manifested. Impending's end step ability (CR 702.176a) on an Overlord that was not cast for its impending cost has nothing to report: no "doesn't
 * trigger" line at each of its controller's end steps.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const ONSLAUGHT = "Valgavoth's Onslaught";
const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };
const lines = (s: GameState, from: number): string[] => s.log.slice(from).map((e) => e.text);

describe('Duskmourn log lines', () => {
  it("CR 701.62b: Valgavoth's Onslaught with X = 0 says it manifests dread 0 times, and nothing is manifested", () => {
    let s = scenario([ONSLAUGHT, 'Forest', 'Grizzly Bears'], { p1: { hand: [ONSLAUGHT], battlefield: ['Forest', 'Forest', 'Forest'], library: ['Grizzly Bears', 'Grizzly Bears'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, ONSLAUGHT, 'hand') });
    if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 0 });
    s = payAll(s);
    const from = s.log.length;
    s = pass(pass(s));
    expect(lines(s, from)).toContain(`${ONSLAUGHT}: manifest dread 0 times.`);
    expect(lines(s, from)).not.toContain(`${ONSLAUGHT}: manifest dread.`);
    expect(Object.values(s.objects).some((o) => o.zone === 'battlefield' && o.faceDown === true)).toBe(false);
  });

  it('CR 702.176a: an Overlord put onto the battlefield without its impending cost logs nothing about time counters at the end step', () => {
    let s = scenario(['Overlord of the Floodpits', 'Island'], { p1: { battlefield: ['Overlord of the Floodpits', 'Island'] } });
    const from = s.log.length;
    for (let i = 0; i < 80 && s.turn.number <= 1 && !s.result; i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
    expect(s.turn.number).toBe(2);
    expect(lines(s, from).filter((l) => /impending|doesn't trigger/.test(l))).toEqual([]);
  });
});

const RUSH = compileCard({ name: 'Test Rush', layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: 'Target creature gains haste until your next turn.', colors: [], keywords: [] } as OracleCard);

describe('an effect that lasts "until your next turn" ends', () => {
  it("CR 611.2a: the line names whose effect ends", () => {
    let s = scenario(['Grizzly Bears'], { p1: { hand: ['Test Rush'], battlefield: ['Grizzly Bears'] }, defs: [RUSH] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Rush', 'hand') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] });
    s = payAll(s);
    s = pass(pass(s));
    const from = s.log.length;
    for (let i = 0; i < 120 && s.turn.number < 3 && !s.result; i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
    expect(s.turn.number).toBe(3);
    expect(lines(s, from)).toContain("Test Rush's effect ends: Alice's turn begins.");
  });
});
