/**
 * Group F, round edh-h-55 (big piece "blocked since your last upkeep"): played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler, two players (p1 is the active player of turns 1, 3, 5; p2 of turns 2, 4). CR cites are from memory (unverified).
 *
 *   CR 509.1, 509.1h, 500.1, 400.7   "At the beginning of your upkeep, put a +1/+1 counter on this creature if it has blocked or been blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it." (Wiitigo)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act } from '../../m3/scenario';
import { answer } from '../../m12/rules/helpers';
import { scenario } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { blockedSinceLastUpkeep } from '../../../src/rules/history';
import { full, named } from '../cmd3/helpers';

function mk(name: string, type: string, text: string, p?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(p ? { power: p[0], toughness: p[1] } : {}) } as OracleCard);
}
const GROWER = mk('Test Grower', 'Creature — Beast', 'This creature enters with six +1/+1 counters on it.\nAt the beginning of your upkeep, put a +1/+1 counter on this creature if it has blocked or been blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it.', ['1', '1']);
const WALL = mk('Test Wall', 'Creature — Wall', 'Defender', ['0', '9']);
const BEAR = mk('Test Bear', 'Creature — Bear', '', ['1', '1']);
const DEFS = [GROWER, WALL, BEAR];

/** Pass (no attackers, no blockers unless `plan` says so) until `done`. `plan.attack`/`plan.block` are used at the first matching declaration. */
interface Plan { attack?: { turn: number; ids: ObjectId[] }; block?: { turn: number; pairs: [ObjectId, ObjectId][] } }
function go(s0: GameState, done: (s: GameState) => boolean, plan: Plan = {}): GameState {
  let s = s0;
  for (let guard = 0; !done(s) && guard < 500; guard++) {
    const d = s.pending;
    if (!d || s.result) break;
    if (d.kind === 'declareAttackers') {
      const ids = plan.attack?.turn === s.turn.number ? plan.attack.ids : [];
      s = answer(s, { kind: 'declareAttackers', attacks: ids.map((attacker) => ({ attacker, defender: s.players.find((p) => p.id !== s.turn.activePlayer)!.id })) });
    } else if (d.kind === 'declareBlockers') {
      const pairs = plan.block?.turn === s.turn.number ? plan.block.pairs : [];
      s = answer(s, { kind: 'declareBlockers', blocks: pairs.map(([blocker, attacker]) => ({ blocker, attacker })) });
    } else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else break;
  }
  return s;
}
const at = (turn: number, step: GameState['turn']['step']) => (s: GameState): boolean => s.turn.number === turn && s.turn.step === step;
const counters = (s: GameState, id: ObjectId): number => s.objects[id]?.counters['+1/+1'] ?? 0;
/** Wiitigo's controller is p1. Its upkeep trigger of turn 3 / 5 resolves on its own (no target). */
const upkeep = (s: GameState, turn: number, plan: Plan): GameState => go(go(s, at(turn, 'upkeep'), plan), at(turn, 'draw'), plan);

describe('the synthetic cards are automated', () => {
  it('every synthetic card plays fully', () => {
    for (const d of DEFS) expect(full(d) && !JSON.stringify(d.faces).includes('"op":"manual"'), `${d.name}: ${JSON.stringify(d.automation)}`).toBe(true);
  });
});

describe('CR 509.1, 509.1h, 500.1: "... put a +1/+1 counter on this creature if it has blocked or been blocked since your last upkeep. Otherwise, remove a +1/+1 counter from it." (Wiitigo)', () => {
  const start = (): { s: GameState; g: ObjectId; wall: ObjectId; bear: ObjectId } => {
    const s0 = scenario([], { p1: { battlefield: ['Test Grower', 'Test Wall'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const s = tweak(s0, (st) => { st.objects[named(s0, 'Test Grower')[0]!]!.counters['+1/+1'] = 6; }); // as if it entered with its six counters
    return { s, g: named(s, 'Test Grower')[0]!, wall: named(s, 'Test Wall')[0]!, bear: named(s, 'Test Bear')[0]! };
  };
  it('it blocked during the opponent\'s turn: the next upkeep puts a counter on it', () => {
    const { s, g, bear } = start();
    const t = upkeep(s, 3, { attack: { turn: 2, ids: [bear] }, block: { turn: 2, pairs: [[g, bear]] } });
    expect(counters(t, g)).toBe(7);
  });
  it('negative: it did not block or get blocked: the upkeep removes a counter', () => {
    const { s, g } = start();
    expect(counters(upkeep(s, 3, {}), g)).toBe(5);
  });
  it('negative: another creature blocked (the Wall), not Wiitigo: a counter is removed', () => {
    const { s, g, wall, bear } = start();
    expect(counters(upkeep(s, 3, { attack: { turn: 2, ids: [bear] }, block: { turn: 2, pairs: [[wall, bear]] } }), g)).toBe(5);
  });
  it('it attacked and was blocked in its own turn 3: that turn\'s upkeep (before the block) removed one, and turn 5\'s upkeep adds one', () => {
    const { s, g, bear } = start();
    const t = upkeep(s, 5, { attack: { turn: 3, ids: [g] }, block: { turn: 3, pairs: [[bear, g]] } });
    expect(counters(t, g)).toBe(6); // 6 -> 5 at turn 3's upkeep (no block since turn 1's upkeep) -> blocked in turn 3, after that upkeep -> 6 at turn 5's upkeep
  });
  it('only since the LAST upkeep: a block in turn 2 counts at turn 3\'s upkeep but not at turn 5\'s', () => {
    const { s, g, bear } = start();
    const plan: Plan = { attack: { turn: 2, ids: [bear] }, block: { turn: 2, pairs: [[g, bear]] } };
    const t3 = upkeep(s, 3, plan);
    expect(counters(t3, g)).toBe(7);
    expect(counters(upkeep(t3, 5, plan), g)).toBe(6);
  });
});

const blockedSince = (s: GameState, id: ObjectId): boolean => blockedSinceLastUpkeep(s, id, 'p1');

describe('CR 500.1, 501.1 (review): an additional upkeep in the same turn starts a new window of "since your last upkeep" (the window is a position in the history, not a turn)', () => {
  it('a block that happened before the latest upkeep of the SAME turn does not count; one after it does', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Grower'] }, p2: { battlefield: [] }, defs: DEFS });
    const g = named(s0, 'Test Grower')[0]!;
    const entry = (ev: 'blocks' | 'draw', subject: ObjectId) => ({ turn: 3, combat: 1, ev, subject, facts: {} }) as never;
    const filler = Array.from({ length: 4 }, () => ({ turn: 3, combat: 0, ev: 'draw', facts: {} }) as never);
    const withHistory = (history: never[]) => tweak(s0, (st) => {
      const p = st.players.find((x) => x.id === 'p1')!;
      p.upkeepTurns = [3, 3]; // the upkeep and the additional upkeep, both in turn 3
      p.upkeepMarks = [0, 5]; // the additional upkeep began at history position 5
      st.history.splice(0, st.history.length, ...history);
      st.turn.number = 5; st.turn.step = 'main1'; st.turn.activePlayer = 'p2';
    });
    // block at position 2 (before the additional upkeep at 5): not since the last upkeep
    expect(blockedSince(withHistory([...filler.slice(0, 2), entry('blocks', g), ...filler.slice(0, 3), entry('draw', g)] as never[]), g)).toBe(false);
    // block at position 6 (after it): counts
    expect(blockedSince(withHistory([...filler, entry('draw', g), entry('blocks', g)] as never[]), g)).toBe(true);
  });
});
