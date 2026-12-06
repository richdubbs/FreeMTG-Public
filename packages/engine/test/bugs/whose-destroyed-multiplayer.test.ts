/**
 * The lines that say what happened to a permanent or spell (destroyed, exiled, returned to hand, countered, tapped, dealt damage, a new controller) name
 * whose it was: in a game of three or more players always, in a two-player game only when both players have one of that name (CR 400.2: the battlefield and
 * the stack are public).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, mpScenario, pass } from '../m12/rules/helpers';

function cast(s: GameState, player: string, spell: string, targets: string[]): GameState {
  s = act(s, { type: 'cast', player, card: find(s, spell, 'hand', player) });
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.map((id) => (/^p\d$/.test(id) ? { kind: 'player', id } : { kind: 'object', id })) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
function resolve(s: GameState): GameState {
  for (let i = 0; i < 12 && s.pending?.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
const actions = (s: GameState, from: number): string[] => s.log.slice(from).filter((e) => e.level === 'action').map((e) => e.text);
const lands = (n: number, land: string): string[] => Array(n).fill(land) as string[];
const bears = (players: number, spell: string, land: string, extra: string[] = []): GameState =>
  mpScenario({ players, ...(players === 2 ? { options: { multiplayer: undefined } } : {}), cards: [spell, land, 'Grizzly Bears', ...extra], zones: { p1: { hand: [spell], battlefield: lands(6, land) }, p2: { battlefield: ['Grizzly Bears'] }, ...(players > 2 ? { p3: { battlefield: ['Grizzly Bears'] } } : {}) } });

describe('whose card in the log, four players', () => {
  it('a board wipe says whose each creature was', () => {
    let s = bears(4, 'Wrath of God', 'Plains');
    const n = s.log.length;
    s = resolve(cast(s, 'p1', 'Wrath of God', []));
    expect(actions(s, n)).toEqual(expect.arrayContaining(["Grizzly Bears (Bob's) is destroyed.", "Grizzly Bears (Carol's) is destroyed."]));
  });

  it('damage and the death it causes say whose', () => {
    let s = bears(4, 'Pyroclasm', 'Mountain');
    const n = s.log.length;
    s = resolve(cast(s, 'p1', 'Pyroclasm', []));
    expect(actions(s, n)).toEqual(expect.arrayContaining([
      "Pyroclasm deals 2 damage to Grizzly Bears (Bob's).", "Pyroclasm deals 2 damage to Grizzly Bears (Carol's).",
      "Grizzly Bears (Bob's) is destroyed (lethal damage from Pyroclasm).", "Grizzly Bears (Carol's) is destroyed (lethal damage from Pyroclasm).",
    ]));
  });

  it('exiled, returned to hand, tapped, a new controller', () => {
    const cases: [string, string, (s: GameState) => string[], string][] = [
      ['Swords to Plowshares', 'Plains', (s) => [find(s, 'Grizzly Bears', 'battlefield', 'p3')], "Grizzly Bears (Carol's) is put into exile."],
      ['Unsummon', 'Island', (s) => [find(s, 'Grizzly Bears', 'battlefield', 'p3')], "Unsummon resolves: Grizzly Bears (Carol's) is put into its owner's hand."],
      ['Frost Breath', 'Island', (s) => [find(s, 'Grizzly Bears', 'battlefield', 'p2'), find(s, 'Grizzly Bears', 'battlefield', 'p3')], "Grizzly Bears (Bob's), Grizzly Bears (Carol's) become tapped."],
      ['Control Magic', 'Island', (s) => [find(s, 'Grizzly Bears', 'battlefield', 'p3')], 'Alice now controls Grizzly Bears (owned by Carol).'],
    ];
    for (const [spell, land, targets, want] of cases) {
      let s = bears(4, spell, land);
      const n = s.log.length;
      s = resolve(cast(s, 'p1', spell, targets(s)));
      expect(actions(s, n)).toContain(want);
    }
  });

  it('a countered spell says whose', () => {
    let s = mpScenario({ cards: ['Counterspell', 'Island', 'Mountain', 'Lightning Bolt'], zones: { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { hand: ['Counterspell'], battlefield: ['Island', 'Island'] } } });
    const n = s.log.length;
    s = pass(cast(s, 'p1', 'Lightning Bolt', ['p3']));
    s = resolve(cast(s, 'p2', 'Counterspell', [s.zones.stack[0]!]));
    expect(actions(s, n)).toContain("Counterspell resolves: Lightning Bolt (Alice's) is countered.");
  });
});

describe('whose card in the log, two players: short unless both have one', () => {
  it('the only Grizzly Bears: no tag', () => {
    let s = bears(2, 'Murder', 'Swamp');
    const n = s.log.length;
    s = resolve(cast(s, 'p1', 'Murder', [find(s, 'Grizzly Bears', 'battlefield', 'p2')]));
    expect(actions(s, n)).toContain('Murder resolves: Grizzly Bears is destroyed.');
  });

  it('both players have one: the wipe says whose', () => {
    let s = mpScenario({ players: 2, options: { multiplayer: undefined }, cards: ['Wrath of God', 'Grizzly Bears'], zones: { p1: { hand: ['Wrath of God'], battlefield: [...lands(4, 'Plains'), 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } } });
    const n = s.log.length;
    s = resolve(cast(s, 'p1', 'Wrath of God', []));
    expect(actions(s, n)).toEqual(expect.arrayContaining(["Grizzly Bears (Alice's) is destroyed.", "Grizzly Bears (Bob's) is destroyed."]));
  });

  it('a new controller in a two-player game names the owner', () => {
    let s = bears(2, 'Control Magic', 'Island');
    const n = s.log.length;
    s = resolve(cast(s, 'p1', 'Control Magic', [find(s, 'Grizzly Bears', 'battlefield', 'p2')]));
    expect(actions(s, n)).toContain('Alice now controls Grizzly Bears (owned by Bob).');
  });
});
