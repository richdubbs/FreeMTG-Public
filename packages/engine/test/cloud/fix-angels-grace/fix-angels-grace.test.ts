/**
 * Angel's Grace ("You can't lose the game this turn and your opponents can't win the game this turn") against loss of life (Exsanguinate), played through a
 * whole turn: the player at 0 or less life stays in the game in every step of the turn, the effect ends in the cleanup step (CR 514.2), and the state-based
 * actions checked there (CR 514.3a, 104.3b, 704.5a) make them lose in that cleanup step, not earlier and not later. Teferi's Protection ("your life total
 * can't change") keeps the life total as it is, into the next turn. The log line of the damage replacement names the player and the life lost.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/types/state';
import { act, advanceTo, answer, castAuto, find, life, pass, scenario } from '../../m3/scenario';

function graceVsExsanguinate(response: string, lifeTotal: number, x: number): GameState {
  let s = scenario([response, 'Plains', 'Exsanguinate', 'Swamp'], {
    p1: { hand: [response], battlefield: ['Plains', 'Plains', 'Plains'] },
    p2: { hand: ['Exsanguinate'], battlefield: Array(10).fill('Swamp') },
    life: lifeTotal,
  });
  s = advanceTo(s, 2, 'main1');
  let t = castAuto(s, 'Exsanguinate', { player: 'p2' });
  if (t.pending?.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: x });
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
  t = pass(t); // p2 passes with Exsanguinate on the stack
  t = castAuto(t, response, { player: 'p1' });
  t = pass(pass(t)); // the response resolves
  return pass(pass(t)); // Exsanguinate resolves
}

/** Pass (answering combat with no attackers) until the game ends or the given turn begins; the steps the game went through, in order. */
function playOut(s: GameState, untilTurn: number): { s: GameState; steps: string[] } {
  const steps: string[] = [];
  for (let guard = 0; guard < 300 && !s.result && s.turn.number < untilTurn; guard++) {
    if (steps[steps.length - 1] !== s.turn.step) steps.push(s.turn.step);
    const d = s.pending;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else s = pass(s);
  }
  if (steps[steps.length - 1] !== s.turn.step) steps.push(s.turn.step);
  return { s, steps };
}

describe("Angel's Grace: can't lose the game this turn, through the whole turn", () => {
  for (const [start, x] of [[1, 1], [6, 8]] as const) {
    it(`at ${start} life against Exsanguinate X = ${x}: in the game until the cleanup step of that turn, then loses there (CR 514.2, 514.3a, 704.5a)`, () => {
      const t = graceVsExsanguinate("Angel's Grace", start, x);
      expect(life(t, 'p1')).toBe(start - x);
      expect(t.result).toBeFalsy();
      const { s, steps } = playOut(t, 3);
      expect(steps).toEqual(expect.arrayContaining(['main1', 'main2', 'end', 'cleanup']));
      expect(s.turn.number).toBe(2);
      expect(s.turn.step).toBe('cleanup');
      expect(s.result?.winner).toBe('p2');
      expect(s.continuousEffects.some((e) => e.effect.s === 'restrict' && e.effect.action === 'lose')).toBe(false);
    });
  }

  it('without Angel\'s Grace the player loses as soon as Exsanguinate resolves (the control case, CR 704.5a)', () => {
    let s = scenario(['Plains', 'Exsanguinate', 'Swamp'], { p2: { hand: ['Exsanguinate'], battlefield: Array(10).fill('Swamp') }, life: 1 });
    s = advanceTo(s, 2, 'main1');
    let t = castAuto(s, 'Exsanguinate', { player: 'p2' });
    if (t.pending?.kind === 'chooseNumber') t = answer(t, { kind: 'chooseNumber', n: 1 });
    while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    t = pass(pass(t));
    expect(t.result?.winner).toBe('p2');
    expect(t.turn.step).toBe('main1');
  });

  it("a life gain before the turn ends saves the player: the check in the cleanup step finds 1 or more life (CR 104.3b)", () => {
    const t = graceVsExsanguinate("Angel's Grace", 1, 1);
    const p1 = t.players.find((p) => p.id === 'p1')!;
    p1.life = 1;
    const { s } = playOut(t, 3);
    expect(s.result).toBeFalsy();
    expect(s.turn.number).toBe(3);
  });

  it("Teferi's Protection: the life total can't change, so Exsanguinate takes nothing and the player is still in the game the next turn", () => {
    const t = graceVsExsanguinate("Teferi's Protection", 1, 1);
    expect(life(t, 'p1')).toBe(1);
    expect(life(t, 'p2')).toBe(1); // no life was lost, so none is gained
    const { s } = playOut(t, 4);
    expect(s.result).toBeFalsy();
    expect(life(s, 'p1')).toBe(1);
  });
});

describe("Angel's Grace: the log line of damage reduced to keep the life total at 1", () => {
  it('names the player and says "loses 0 life instead of 3", never a bare "0 life" that reads as a life total', () => {
    let s = scenario(["Angel's Grace", 'Plains', 'Lightning Bolt', 'Mountain'], {
      p1: { hand: ["Angel's Grace"], battlefield: ['Plains'] },
      p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] },
      life: 1,
    });
    s = advanceTo(s, 2, 'main1');
    let t = act(s, { type: 'cast', player: 'p2', card: find(s, 'Lightning Bolt', 'hand', 'p2') });
    if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    t = pass(t);
    t = castAuto(t, "Angel's Grace", { player: 'p1' });
    t = pass(pass(t));
    t = pass(pass(t)); // Lightning Bolt resolves: 3 damage, the life lost is reduced to 0
    expect(life(t, 'p1')).toBe(1);
    const lines = t.log.map((l) => l.text);
    expect(lines).toContain("Alice loses 0 life instead of 3 (Angel's Grace).");
    expect(lines.some((l) => /: 0 life instead of/.test(l))).toBe(false);
  });
});
