/**
 * Log lines of the game screen: the vote tally of a vote for objects names every object with the most votes (CR 701.38a); a spell cast for a life
 * payment says what was paid once ("by paying 1 life", CR 118.9, 601.2b).
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../src/index';
import { act, answer, drive, find, mpScenario, pass } from '../m12/rules/helpers';
import { scenario } from '../m3/scenario';

const logText = (s: GameState): string[] => s.log.map((e) => (typeof e === 'string' ? e : (e as { text: string }).text));

describe("CR 701.38a: Council's Judgment's tally line", () => {
  it('names each of four permanents tied for most votes', () => {
    const s0 = mpScenario({
      cards: ["Council's Judgment", 'Grizzly Bears', 'Hill Giant', 'Elite Vanguard', 'Plains'],
      zones: { p1: { hand: ["Council's Judgment"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Grizzly Bears', 'Hill Giant'] }, p3: { battlefield: ['Hill Giant', 'Elite Vanguard'] } },
    });
    const ids = [find(s0, 'Grizzly Bears', 'battlefield', 'p2'), find(s0, 'Hill Giant', 'battlefield', 'p2'), find(s0, 'Hill Giant', 'battlefield', 'p3'), find(s0, 'Elite Vanguard', 'battlefield', 'p3')];
    let s = drive(act(s0, { type: 'cast', player: 'p1', card: find(s0, "Council's Judgment", 'hand', 'p1') }));
    for (let i = 0; i < 8 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
    for (const id of ids) s = answer(s, { kind: 'chooseObjects', ids: [id] });
    const line = logText(s).find((l) => l.startsWith('The votes:'))!;
    const named = line.split('Most votes or tied for most (1): ')[1]!;
    expect(named.split(', ')).toHaveLength(4);
    expect(s.zones.exile).toHaveLength(4);
  });
});

describe("CR 118.9: a cast for life with Bolas's Citadel", () => {
  it('is logged as "by paying 1 life", not "by paying Pay 1 life"', () => {
    let s = scenario(["Bolas's Citadel", 'Lightning Bolt', 'Swamp'], { p1: { battlefield: ["Bolas's Citadel"], library: ['Lightning Bolt', 'Swamp'] } });
    const la = legalActions(s, 'p1').find((a) => a.label.startsWith('Cast Lightning Bolt'))!;
    s = act(s, la.action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    const line = logText(s).find((l) => / casts Lightning Bolt/.test(l))!;
    expect(line).toMatch(/casts Lightning Bolt from their library by paying 1 life\b/);
    expect(line).not.toMatch(/Pay 1 life/);
  });
});
