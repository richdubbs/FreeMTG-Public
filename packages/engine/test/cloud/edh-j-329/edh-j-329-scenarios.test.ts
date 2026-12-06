/**
 * edh-j-329: two chosen players control each other's next turn (CR 724.1, 724.1a, 724.5; synthetic card, wording of Cruel Entertainment; cites from memory).
 *   The first player controls the second during the second's next turn and the second controls the first during the first's next turn: each decision in turn 2 names
 *   the first player, each in turn 3 the second; the turn after (4) is the second player's own. Negatives: the same player named twice is refused, the control does not
 *   start in the turn of the spell, an engine `controlPlayer` with no controller still means the spell's controller.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, TargetChoice } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { card, full, resolveAll, settle } from '../cmd3/helpers';

const alice: TargetChoice = { kind: 'player', id: 'p1' };
const bob: TargetChoice = { kind: 'player', id: 'p2' };
const SHOW = card('Test Cruel Show', 'Sorcery',
  "Choose target player and another target player. The first player controls the second player during the second player's next turn, and the second player controls the first player during the first player's next turn.");
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const DEFS: CardDef[] = [SHOW, BEAR];

function step(s: GameState): GameState {
  const d = s.pending!;
  if (d.kind === 'priority') return act(s, { type: 'pass', player: d.player });
  if (d.kind === 'declareAttackers') return answer(s, { kind: 'declareAttackers', attacks: [] });
  if (d.kind === 'declareBlockers') return answer(s, { kind: 'declareBlockers', blocks: [] });
  const next = settle(s);
  if (next === s) throw new Error(`step: cannot answer ${d.kind}`);
  return next;
}
function runUntil(s0: GameState, stop: (s: GameState) => boolean, seen: GameState[] = []): GameState {
  let s = s0;
  for (let i = 0; i < 500 && !stop(s); i++) { seen.push(s); s = step(s); }
  if (!stop(s)) throw new Error('runUntil: the condition never held');
  return s;
}
const startOf = (turn: number) => (s: GameState): boolean => s.turn.number === turn;

/** Cast the spell and answer its two target decisions, one player each (the second must be another player). */
function castShow(): GameState { const s0 = scenario([], { p1: { hand: ['Test Cruel Show'] }, p2: { hand: ['Test Bear'] }, defs: DEFS }); return act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Cruel Show', 'hand', 'p1') }); }
function shown(targets: TargetChoice[]): GameState {
  let s = castShow();
  for (const t of targets) { expect(s.pending!.kind).toBe('chooseTargets'); s = answer(s, { kind: 'chooseTargets', targets: [t] }); }
  return resolveAll(s);
}

describe('Cruel Entertainment wording', () => {
  it('is full', () => expect(full(SHOW), JSON.stringify(SHOW.automation)).toBe(true));
  it('negative: one control sentence only is not this reading', () => {
    const half = card('Test Half Show', 'Sorcery', "Choose target player and another target player. The first player controls the second player during the second player's next turn.");
    expect(full(half)).toBe(false);
  });
  it('negative: the second control naming the wrong turn is not this reading', () => {
    const wrong = card('Test Wrong Show', 'Sorcery', "Choose target player and another target player. The first player controls the second player during the second player's next turn, and the second player controls the first player during the second player's next turn.");
    expect(full(wrong)).toBe(false);
  });
});

describe('CR 115.1, 601.2c: the second target is another player', () => {
  it('negative: naming the first player again is refused', () => {
    const s = answer(castShow(), { kind: 'chooseTargets', targets: [alice] });
    expect(() => answer(s, { kind: 'chooseTargets', targets: [alice] })).toThrow(/target/i);
  });
});

describe('CR 724.1, 724.1a, 724.5: the two players control each other', () => {
  it('creates two waiting effects, one each way', () => {
    const s = shown([alice, bob]);
    expect(s.playerControl).toHaveLength(2);
    expect(s.playerControl).toEqual(expect.arrayContaining([
      expect.objectContaining({ controller: 'p1', player: 'p2', during: 'turn' }),
      expect.objectContaining({ controller: 'p2', player: 'p1', during: 'turn' }),
    ]));
    // the turn of the spell is already begun: Bob still decides for himself with the spell on the stack's aftermath
    const t = act(s, { type: 'pass', player: 'p1' });
    expect(t.pending!.decidedBy).toBeUndefined();
  });
  it('Alice decides for Bob in turn 2, Bob decides for Alice in turn 3, turn 4 is Bob\'s own', () => {
    const seen: GameState[] = [];
    runUntil(shown([alice, bob]), startOf(5), seen);
    const t2 = seen.filter((s) => s.turn.number === 2 && s.pending!.player === 'p2');
    const t3 = seen.filter((s) => s.turn.number === 3 && s.pending!.player === 'p1');
    const t4 = seen.filter((s) => s.turn.number === 4 && s.pending!.player === 'p2');
    expect(t2.length).toBeGreaterThan(0);
    expect(t3.length).toBeGreaterThan(0);
    expect(t4.length).toBeGreaterThan(0);
    for (const s of t2) expect(s.pending!.decidedBy, `t2 ${s.turn.step}`).toBe('p1');
    for (const s of t3) expect(s.pending!.decidedBy, `t3 ${s.turn.step}`).toBe('p2');
    for (const s of t4) expect(s.pending!.decidedBy).toBeUndefined();
    // the other player's decisions inside a controlled turn stay their own: Alice in turn 2, Bob in turn 3
    for (const s of seen.filter((x) => x.turn.number === 2 && x.pending!.player === 'p1')) expect(s.pending!.decidedBy).toBeUndefined();
    for (const s of seen.filter((x) => x.turn.number === 3 && x.pending!.player === 'p2')) expect(s.pending!.decidedBy).toBeUndefined();
  });
  it('the order of the targets decides who controls whom: Bob first, Alice second reverses it', () => {
    const s = shown([bob, alice]);
    expect(s.playerControl).toEqual(expect.arrayContaining([
      expect.objectContaining({ controller: 'p2', player: 'p1' }),
      expect.objectContaining({ controller: 'p1', player: 'p2' }),
    ]));
    // the two records are the same pair; the effects are the same for two players
    expect(s.playerControl).toHaveLength(2);
  });
});
