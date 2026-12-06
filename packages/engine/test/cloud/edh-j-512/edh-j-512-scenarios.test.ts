/**
 * edh-j-512: the round's cards played through the engine with synthetic cards (invented names, the cards' own wordings). Each test is named after the rule it checks, with its negative case.
 *
 *   CR 113.1, 113.3, 611.2a, 613.1f   "{T}: Put a music counter on target creature. If it doesn't have "A," it gains that ability." (Musician)
 *   CR 118.12a, 122.1, 701.8          "At the beginning of your upkeep, destroy this creature unless you pay {1} for each music counter on it." (the granted ability)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, findAll, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { card, counters, full, inYard, resolveAll, settle } from '../cmd3/helpers';

const GRANT = 'At the beginning of your upkeep, destroy this creature unless you pay {1} for each music counter on it.';
const PIANIST = card('Test Pianist', 'Creature — Human Wizard', `{T}: Put a music counter on target creature. If it doesn't have "At the beginning of your upkeep, destroy this creature unless you pay {1} for each music counter on it," it gains that ability.`, ['1', '3'], '{0}');
const BEAR = card('Test Bear', 'Creature — Bear', 'Trample', ['2', '2'], '{1}');
const HASGRANT = card('Test Ward Bear', 'Creature — Bear', GRANT, ['2', '2'], '{1}');

const grantsOn = (s: GameState, id: ObjectId): number => getChars(s, id)!.abilities.filter(({ def }) => 'text' in def && /destroy .* unless you pay \{1\} for each music counter/i.test(def.text)).length;

function play(battlefield: string[], targetName: string, pianists = 1): { s: GameState; target: ObjectId } {
  let s = scenario([], { defs: [PIANIST, BEAR, HASGRANT], p1: { battlefield } });
  const target = find(s, targetName, 'battlefield', 'p1');
  for (const pid of findAll(s, 'Test Pianist', 'battlefield', 'p1').slice(0, pianists)) {
    s = act(s, { type: 'activate', player: 'p1', source: pid, ability: activatedAbilities(s, s.objects[pid]!)[0]!.key } as never);
    s = settle(s, { targets: [{ kind: 'object', id: target }] });
    s = resolveAll(s);
  }
  return { s, target };
}

describe('CR 113.1, 113.3, 611.2a: "If it doesn\'t have <ability>, it gains that ability" (Musician)', () => {
  it('is full', () => expect(full(PIANIST)).toBe(true));
  it('a creature without the ability gets a music counter and the ability', () => {
    const { s, target } = play(['Test Pianist', 'Test Bear'], 'Test Bear');
    expect(counters(s, target, 'music')).toBe(1);
    expect(grantsOn(s, target)).toBe(1);
  });
  it('a second activation on the same creature puts another counter and does NOT add the ability a second time (negative case)', () => {
    const { s, target } = play(['Test Pianist', 'Test Pianist', 'Test Bear'], 'Test Bear', 2);
    expect(counters(s, target, 'music')).toBe(2);
    expect(grantsOn(s, target)).toBe(1);
  });
  it('a creature that already has the very ability printed on it gets the counter and no second copy (negative case)', () => {
    const { s, target } = play(['Test Pianist', 'Test Ward Bear'], 'Test Ward Bear');
    expect(counters(s, target, 'music')).toBe(1);
    expect(grantsOn(s, target)).toBe(1);
  });
  it('the ability is gained permanently: it is still there after the turn ends', () => {
    const { s, target } = play(['Test Pianist', 'Test Bear', 'Plains', 'Plains'], 'Test Bear');
    const later = throughUpkeep(s, true);
    expect(grantsOn(later, target)).toBe(1);
  });
});

/** Pass priority through to the next turn's upkeep of p1 (answering the decisions on the way) and stop at its draw step, after the upkeep trigger resolved. `pay`: the answer to the "pay?" question. */
function throughUpkeep(s0: GameState, pay: boolean): GameState {
  let s = s0;
  const start = s.turn.number;
  for (let i = 0; i < 300; i++) {
    const p = s.pending;
    if (!p) break;
    if (s.turn.number > start && s.turn.activePlayer === 'p1' && s.turn.step === 'draw' && p.kind === 'priority') return s;
    if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player } as never);
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as never);
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as never);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: pay } as never);
    else s = settle(s, { yes: pay });
  }
  return s;
}

describe('CR 118.12a, 701.8: "destroy this creature unless you pay {1} for each music counter on it" (the granted ability)', () => {
  const upkeep = (counts: number, pay: boolean, lands = 2): { s: GameState; bear: ObjectId; before: number } => {
    const s0 = scenario([], { defs: [HASGRANT], p1: { battlefield: [...Array(lands).fill('Plains'), 'Test Ward Bear'] } });
    const bear = find(s0, 'Test Ward Bear', 'battlefield', 'p1');
    s0.objects[bear]!.counters['music'] = counts;
    // the scenario starts in p1's main phase: go round to p1's next upkeep (p2's turn in between)
    const s = throughUpkeep(s0, pay);
    return { s, bear, before: s0.turn.number };
  };
  const tapped = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.tapped).length;
  it('paying {1} per counter keeps it, and with two counters that costs {2} (two lands tapped)', () => {
    const { s, bear } = upkeep(2, true);
    expect(inYard(s, 'Test Ward Bear')).toBe(false);
    expect(s.objects[bear]!.zone).toBe('battlefield');
    expect(tapped(s)).toBe(2);
  });
  it('not paying destroys it (negative case)', () => {
    const { s, bear } = upkeep(2, false);
    expect(inYard(s, 'Test Ward Bear')).toBe(true);
    expect(s.zones.battlefield).not.toContain(bear);
  });
  it('wanting to pay but short of mana: with three counters and two lands it is destroyed (negative case)', () => {
    const { s, bear } = upkeep(3, true);
    expect(inYard(s, 'Test Ward Bear')).toBe(true);
    expect(s.zones.battlefield).not.toContain(bear);
  });
});
