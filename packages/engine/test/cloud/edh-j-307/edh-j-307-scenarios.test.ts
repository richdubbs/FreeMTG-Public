/**
 * edh-j-307: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented, design 6.10).
 * CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, battlefieldNames, find, life, pass, reject, scenario, zoneNames } from '../../m3/scenario';
import { card, counters, full, tokens } from '../cmd3/helpers';
import { cantHappen } from '../../../src/statics/hooks';
import { getChars } from '../../../src/rules/characteristics';
import { castMethods } from '../../../src/actions/cast';
import { castFaceDown, faceDownOf, resolveTop, synthetic, turnUp } from '../../m6/face-down/support';

/** Answer every decision with `pick` (else its first or least answer) until the stack is empty and a player has priority. */
type Pick = (d: NonNullable<GameState['pending']>) => unknown;
function run(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let guard = 0; s.pending && guard < 80; guard++) {
    const d = s.pending;
    const mine = pick(d);
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (mine !== undefined) { s = answer(s, mine as never); continue; }
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as { options: ObjectId[] }).options.slice(0, (d as { min: number }).min) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as { options: { id: string }[] }).options[0]!.id] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as { items: { id: string }[] }).items.map((x) => x.id) });
    else break;
  }
  return s;
}
const cast = (s: GameState, name: string, targets: TargetChoice[][] = [], pick: Pick = () => undefined, player = 'p1'): GameState => {
  const queue = [...targets];
  return run(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), (d) => (d.kind === 'chooseTargets' && queue.length > 0 ? { kind: 'chooseTargets', targets: queue.shift() } : pick(d)));
};
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });


describe('CR 115.1, 400.1, 707.2, 111.1: "Choose target artifact card in a graveyard or artifact on the battlefield. Create three tokens that are copies of it."', () => {
  const FORGE = card('Test Forge', 'Sorcery', 'Choose target artifact card in a graveyard or artifact on the battlefield. Create three tokens that are copies of it.');
  const RING = card('Test Ring', 'Artifact', 'You gain 1 life.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const DEFS = [FORGE, RING, BEAR];
  it('is understood', () => expect(full(FORGE)).toBe(true));
  it('candidates: artifact cards in any graveyard and artifacts on the battlefield, no other card, no artifact in a hand', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Forge', 'Test Ring'], graveyard: ['Test Ring', 'Test Bear'], battlefield: ['Test Bear'] }, p2: { graveyard: ['Test Ring'], battlefield: ['Test Ring'], hand: ['Test Ring'] } });
    const mineYard = find(s, 'Test Ring', 'graveyard', 'p1');
    const theirYard = find(s, 'Test Ring', 'graveyard', 'p2');
    const theirField = find(s, 'Test Ring', 'battlefield', 'p2');
    let offered: ObjectId[] = [];
    s = cast(s, 'Test Forge', [], (d) => {
      if (d.kind !== 'chooseTargets') return undefined;
      offered = (d as { objects: ObjectId[] }).objects;
      return { kind: 'chooseTargets', targets: [obj(theirField)] };
    });
    expect([...offered].sort()).toEqual([mineYard, theirYard, theirField].sort());
    expect(tokens(s)).toHaveLength(3);
  });
  it('a card in a graveyard is copied three times, and the card stays in the graveyard', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Forge'] }, p2: { graveyard: ['Test Ring'] } });
    const inYard = find(s, 'Test Ring', 'graveyard', 'p2');
    s = cast(s, 'Test Forge', [[obj(inYard)]]);
    expect(tokens(s)).toHaveLength(3);
    expect(tokens(s).every((id) => getChars(s, id)!.name === 'Test Ring' && getChars(s, id)!.types.includes('Artifact'))).toBe(true);
    expect(zoneNames(s, 'graveyard', 'p2')).toContain('Test Ring');
  });
  it('no artifact anywhere: the spell has no legal target and cannot be cast', () => {
    const s = scenario([], { defs: DEFS, p1: { hand: ['Test Forge'], graveyard: ['Test Bear'], battlefield: ['Test Bear'] } });
    expect(() => act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Forge', 'hand', 'p1') })).toThrow();
  });
});

describe('CR 205.2a, 608.2c, 701.17a, 614.1: "Choose target permanent card in your graveyard. You may sacrifice a permanent that shares a card type with the chosen card. If you do, return the chosen card ..."', () => {
  const CALL = card('Test Call', 'Sorcery', 'Choose target permanent card in your graveyard. You may sacrifice a permanent that shares a card type with the chosen card. If you do, return the chosen card from your graveyard to the battlefield and it gains "If this permanent would leave the battlefield, exile it instead of putting it anywhere else."');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const WOLF = card('Test Wolf', 'Creature — Wolf', '', ['3', '3']);
  const RING = card('Test Ring', 'Artifact', 'You gain 1 life.');
  const DEFS = [CALL, BEAR, WOLF, RING];
  it('is understood', () => expect(full(CALL)).toBe(true));
  it('chosen creature card: only a creature may be sacrificed; the card returns', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Call'], graveyard: ['Test Wolf'], battlefield: ['Test Bear', 'Test Ring', 'Test Wolf'] } });
    const wolf = find(s, 'Test Wolf', 'graveyard', 'p1');
    const ring = find(s, 'Test Ring', 'battlefield', 'p1');
    let offered: ObjectId[] = [];
    s = cast(s, 'Test Call', [[obj(wolf)]], (d) => {
      if (d.kind === 'chooseObjects') { offered = (d as { options: ObjectId[] }).options; return { kind: 'chooseObjects', ids: [offered[0]!] }; }
      return undefined;
    });
    expect(offered).toHaveLength(2); // the Bear and the Wolf on the battlefield
    expect(offered).not.toContain(ring); // (the artifact shares no card type with the chosen creature card)
    expect(battlefieldNames(s, 'p1').filter((n) => n === 'Test Wolf')).toHaveLength(2); // the one in play and the returned card
    expect(battlefieldNames(s, 'p1')).not.toContain('Test Bear'); // the sacrificed creature
    expect(zoneNames(s, 'graveyard', 'p1')).not.toContain('Test Wolf');
  });
  it('no permanent shares a card type with the chosen card: nothing can be sacrificed and the card stays in the graveyard', () => {
    let s = scenario([], { defs: DEFS, p1: { hand: ['Test Call'], graveyard: ['Test Wolf'], battlefield: ['Test Ring'] } });
    const wolf = find(s, 'Test Wolf', 'graveyard', 'p1');
    s = cast(s, 'Test Call', [[obj(wolf)]]);
    expect(zoneNames(s, 'graveyard', 'p1')).toContain('Test Wolf');
    expect(battlefieldNames(s, 'p1')).toEqual(['Test Ring']);
  });
});
