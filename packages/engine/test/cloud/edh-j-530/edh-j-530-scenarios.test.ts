/**
 * edh-j-530: the round's card played through the engine with a synthetic card (invented name, the card's own wording).
 *
 *   CR 702.62a, 707.10, 603.7, 122.1, 107.3   "X can't be 0. Target spell's controller exiles it with X delay counters on it. At the beginning of each of that player's upkeeps, if that card is
 *                                              exiled, remove a delay counter from it. If the card has no delay counters on it, the player puts it onto the stack as a copy of the original spell."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
}
const noManual = (d: CardDef): string[] => d.faces.flatMap((f) => f.abilities.filter((a) => a.kind === 'manual').map((a) => a.text));
const MEDDLE = card('Test Meddling', 'Instant', "X can't be 0.\nTarget spell's controller exiles it with X delay counters on it.\nAt the beginning of each of that player's upkeeps, if that card is exiled, remove a delay counter from it. If the card has no delay counters on it, the player puts it onto the stack as a copy of the original spell.", '{X}');
const GAIN = card('Test Gain', 'Sorcery', 'You gain 5 life.');
const LAND = card('Test Land', 'Land', '{T}: Add {C}.');
const LIB = Array(12).fill('Test Land') as string[];
const life = (s: GameState, p: 'p1' | 'p2' = 'p1'): number => s.players.find((x) => x.id === p)!.life;
const gainOnStack = (s: GameState): string => s.zones.stack.find((id) => s.objects[id]!.defId === 'Test Gain')!;
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId);

/** Drive the game: answer every decision the way `script` says (chooseNumber: X), pass priority otherwise, until `stop` holds or 200 steps. */
function run(s0: GameState, x: number, stop: (s: GameState) => boolean): GameState {
  let s = s0;
  for (let i = 0; i < 200 && !stop(s) && s.pending; i++) {
    const p = s.pending;
    if (p.kind === 'priority') s = act(s, { type: 'pass', player: p.player });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x } as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: gainOnStack(s) }] } as never);
    else break;
  }
  return s;
}

describe('CR 702.62a, 707.10, 122.1: Ertai\'s Meddling', () => {
  it('is automated', () => expect(noManual(MEDDLE)).toEqual([]));
  it('exiles the target spell with X delay counters; two upkeeps later the last counter goes and a copy of the spell resolves', () => {
    const s0 = scenario([], { defs: [MEDDLE, GAIN, LAND], p1: { hand: ['Test Gain', 'Test Meddling'], battlefield: ['Test Land', 'Test Land', 'Test Land'], library: LIB }, p2: { library: LIB } });
    let s = settleCast(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gain', 'hand', 'p1') }));
    s = settleCast(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meddling', 'hand', 'p1') }));
    s = run(s, 1, (t) => exiled(t).includes('Test Gain'));
    expect(exiled(s)).toContain('Test Gain');
    const card1 = Object.values(s.objects).find((o) => o.defId === 'Test Gain' && o.zone === 'exile')!;
    expect(card1.counters?.delay).toBe(1);
    const before = life(s);
    s = run(s, 1, (t) => life(t) > before);
    expect(life(s)).toBe(before + 5);
  });
  it('with X = 2 the first upkeep only takes one counter off (no copy yet); the second puts the card itself on the stack as a copy of the spell; once resolved it is in the graveyard, not exile', () => {
    const s0 = scenario([], { defs: [MEDDLE, GAIN, LAND], p1: { hand: ['Test Gain', 'Test Meddling'], battlefield: ['Test Land', 'Test Land', 'Test Land'], library: LIB }, p2: { library: LIB } });
    let s = settleCast(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gain', 'hand', 'p1') }), 2);
    s = settleCast(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meddling', 'hand', 'p1') }), 2);
    s = run(s, 2, (t) => exiled(t).includes('Test Gain'));
    const delay = (t: GameState): number | undefined => Object.values(t.objects).find((o) => o.defId === 'Test Gain' && o.zone === 'exile')?.counters?.delay;
    expect(delay(s)).toBe(2);
    const before = life(s);
    s = run(s, 2, (t) => delay(t) === 1);
    expect(delay(s)).toBe(1);
    expect(life(s)).toBe(before);
    s = run(s, 2, (t) => life(t) > before);
    expect(life(s)).toBe(before + 5);
    expect(exiled(s)).not.toContain('Test Gain');
    expect(Object.values(s.objects).some((o) => o.defId === 'Test Gain' && o.zone === 'graveyard')).toBe(true);
  });
  it('X can\'t be 0: with no X announced the spell is not cast', () => {
    const s0 = scenario([], { defs: [MEDDLE, GAIN, LAND], p1: { hand: ['Test Gain', 'Test Meddling'], battlefield: ['Test Land', 'Test Land', 'Test Land'], library: LIB }, p2: { library: LIB } });
    const s = settleCast(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Gain', 'hand', 'p1') }));
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meddling', 'hand', 'p1') });
    expect(t.pending?.kind).toBe('chooseNumber');
    expect((t.pending as { min: number }).min).toBe(1);
  });
});

function settleCast(t: GameState, x = 1): GameState {
  let s = t;
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: x } as DecisionAnswer);
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: gainOnStack(s) }] } as never);
    else break;
  }
  return s;
}
