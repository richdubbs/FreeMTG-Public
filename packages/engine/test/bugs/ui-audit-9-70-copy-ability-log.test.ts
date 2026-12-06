/**
 * The log line for a copy of an ability names whose ability it is (CR 707.10, 113.7a): "Alice puts a copy of Mulldrifter's ability onto the stack", not
 * "a copy of ability of Mulldrifter".
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
function settle(s0: GameState, targets: TargetChoice[] = []): GameState {
  let s = s0;
  while (s.pending && s.pending.kind !== 'priority') {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else break;
  }
  return s;
}
const DRIFTER = card('Mulldrifter', 'Creature — Elemental', 'When Mulldrifter enters, draw two cards.', ['2', '2']);
const RESONATOR = card('Strionic Resonator', 'Artifact', '{T}: Copy target triggered ability you control. You may choose new targets for the copy.');

describe('CR 707.10: a copy of an ability in the log', () => {
  it('Strionic Resonator copying Mulldrifter\'s enter trigger', () => {
    let s = scenario([], { p1: { hand: ['Mulldrifter'], battlefield: ['Strionic Resonator'], library: Array(6).fill('Mulldrifter') }, defs: [DRIFTER, RESONATOR] });
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Mulldrifter', 'hand', 'p1') }));
    s = settle(passBoth(s));
    const trigger = s.zones.stack[s.zones.stack.length - 1]!;
    expect(s.objects[trigger]?.kind).toBe('ability');
    const res = find(s, 'Strionic Resonator', 'battlefield', 'p1');
    s = settle(act(s, { type: 'activate', player: 'p1', source: res, ability: 'p:0:0' } as never), [{ kind: 'object', id: trigger }]);
    s = settle(passBoth(s));
    const text = s.log.map((l) => l.text).filter((t) => /puts .*copy/.test(t));
    expect(text).toEqual(["The ability of Strionic Resonator resolves: Alice puts a copy of Mulldrifter's ability onto the stack."]);
  });
});
