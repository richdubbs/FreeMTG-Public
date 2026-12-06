/**
 * edh-h-57 (Commander group F, round edh-h-57): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 508.1d, 611.2c, 603.7, 602.5b   "Non-Wall creatures the active player controls attack this turn if able. At the beginning of the next end step, destroy each of those creatures
 *                                       that didn't attack this turn. Activate only during an opponent's turn and only before combat." (Maddening Imp)
 *   ("those creatures" are fixed as the ability resolves, CR 603.7c; the requirement itself is not, CR 611.2c; no ruling was reachable: recorded)
 *   CR 102.3, 810.2                    "When ~ enters, if it's not a token, each of your teammates creates a token that's a copy of ~." (Imperial Mask)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { activatedAbilities, applyAction } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const zone = (s: GameState, z: 'hand' | 'graveyard', p: string): string[] => s.zones[z][p]!.map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
/** Passes priority and answers every decision by its default until `done` holds (pay automatically, keep the order offered, say no, take the fewest objects, declare nothing). */
function driveUntil(s0: GameState, done: (s: GameState) => boolean, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 400 && s.pending && !done(s); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const quiet = (s: GameState): boolean => s.zones.stack.length === 0 && s.pending?.kind === 'priority';
const key = (s: GameState, source: ObjectId): string => activatedAbilities(s, s.objects[source]!)[0]!.key;
/** Whether the activation is refused; a refusal must be the activation restriction's (CR 602.5b). */
const cantActivate = (s: GameState, player: string, source: ObjectId): boolean => {
  const r = applyAction(s, { type: 'activate', player, source, ability: key(s, source) });
  if (r.error === undefined) return false;
  expect(r.error.rules, r.error.message).toContain('CR 602.5b');
  return true;
};

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', ['0', '4'], '{W}');
const CUB = card('Test Cub', 'Creature — Bear', '', ['2', '2'], '{0}');

describe('CR 508.1d, 611.2c, 603.7, 602.5b: "{0}: Non-Wall creatures the active player controls attack this turn if able. At the beginning of the next end step, destroy each of those creatures that didn\'t attack this turn. Activate only during an opponent\'s turn and only before combat."', () => {
  // {0}, not {T}: the opponent's Imp would be summoning sick on turn 1 (CR 302.6) and every refusal below must be the restriction's
  const IMP = card('Test Imp', 'Creature — Imp', "Flying\n{0}: Non-Wall creatures the active player controls attack this turn if able. At the beginning of the next end step, destroy each of those creatures that didn't attack this turn. Activate only during an opponent's turn and only before combat.", ['1', '1'], '{2}{B}');
  const defs = [IMP, BEAR, OGRE, WALL, CUB];
  /** p1's turn, first main phase; p2 (the Imp's controller) has priority and activates it. */
  const activated = (p1: (string | { name: string; tapped: boolean })[], hand: string[] = []): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: p1, hand }, p2: { battlefield: ['Test Imp'] } });
    const s = pass(s0);
    expect(s.pending?.player).toBe('p2');
    const imp = find(s, 'Test Imp', 'battlefield', 'p2');
    return driveUntil(act(s, { type: 'activate', player: 'p2', source: imp, ability: key(s, imp) }), quiet);
  };
  it('is full', () => expect(full(IMP)).toBe(true));
  it('the active player\'s non-Wall creatures must attack: declaring no attackers is refused; the one that attacked survives the end step, the tapped one that could not attack is destroyed, the Wall is untouched', () => {
    let s = activated(['Test Bear', { name: 'Test Ogre', tapped: true }, 'Test Wall']);
    s = toDeclareAttackers(s);
    expect(() => declareAttackers(s, [])).toThrow();
    s = declareAttackers(s, [[find(s, 'Test Bear', 'battlefield', 'p1'), 'p2']]);
    s = driveUntil(s, (x) => x.turn.activePlayer === 'p2');
    expect(field(s, 'p1')).toEqual(['Test Bear', 'Test Wall']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Ogre']);
  });
  it('"those creatures" are the ones of the description as it resolved (CR 603.7c): a creature that enters afterwards and does not attack is not destroyed; a Wall never is', () => {
    let s = activated([{ name: 'Test Ogre', tapped: true }, 'Test Wall'], ['Test Cub']);
    while (s.pending?.player !== 'p1') s = pass(s);
    s = driveUntil(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Cub', 'hand', 'p1') }), quiet);
    s = driveUntil(s, (x) => x.turn.activePlayer === 'p2');
    expect(field(s, 'p1')).toEqual(['Test Cub', 'Test Wall']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Ogre']);
  });
  it('the turn ends early (no end step this turn): at the next end step, in the Imp controller\'s own turn, it is still the first player\'s creatures that are destroyed, never the new active player\'s (review)', () => {
    const STOP = card('Test Stop', 'Artifact', '{0}: End the turn. Activate only during your turn.', undefined, '{0}');
    expect(full(STOP)).toBe(true);
    const s0 = scenario([], { defs: [...defs, STOP], p1: { battlefield: ['Test Bear', 'Test Stop'] }, p2: { battlefield: ['Test Imp', 'Test Ogre'] } });
    let s = pass(s0);
    const imp = find(s, 'Test Imp', 'battlefield', 'p2');
    s = driveUntil(act(s, { type: 'activate', player: 'p2', source: imp, ability: key(s, imp) }), quiet);
    while (s.pending?.player !== 'p1') s = pass(s);
    const stop = find(s, 'Test Stop', 'battlefield', 'p1');
    s = driveUntil(act(s, { type: 'activate', player: 'p1', source: stop, ability: key(s, stop) }), (x) => x.turn.activePlayer === 'p2');
    s = driveUntil(s, (x) => x.turn.activePlayer === 'p1'); // p2's turn: no attack; its end step
    expect(field(s, 'p2')).toEqual(['Test Imp', 'Test Ogre']);
    expect(zone(s, 'graveyard', 'p1')).toEqual(['Test Bear']);
  });
  it('the opponent who activated it is not the active player: their own creatures are neither forced nor destroyed', () => {
    const s0 = activated(['Test Bear']);
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const s = driveUntil(s0, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1', (p) => (p.kind === 'declareAttackers' && p.player === 'p1' ? { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p2' }] } : undefined));
    expect(field(s, 'p2')).toEqual(['Test Imp']);
    expect(field(s, 'p1')).toEqual(['Test Bear']);
  });
  it('not during its controller\'s own turn, and in an opponent\'s turn not once combat has begun or after it', () => {
    const own = scenario([], { defs, p1: { battlefield: ['Test Imp'] }, p2: { battlefield: ['Test Bear'] } });
    expect(cantActivate(own, 'p1', find(own, 'Test Imp', 'battlefield', 'p1'))).toBe(true);
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Imp'] } });
    const imp = find(s0, 'Test Imp', 'battlefield', 'p2');
    let s = pass(s0);
    expect(cantActivate(s, 'p2', imp)).toBe(false); // the first main phase of an opponent's turn
    s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']]);
    while (s.pending?.kind === 'priority' && s.pending.player !== 'p2') s = pass(s);
    expect(s.turn.step).toBe('declareAttackers');
    expect(cantActivate(s, 'p2', imp)).toBe(true);
    s = driveUntil(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority' && x.pending.player === 'p2');
    expect(cantActivate(s, 'p2', imp)).toBe(true);
  });
});

describe('CR 102.3, 810.2: "When ~ enters, if it\'s not a token, each of your teammates creates a token that\'s a copy of ~. You have hexproof."', () => {
  const MASK = card('Test Mask', 'Enchantment', "When this enchantment enters, if it's not a token, each of your teammates creates a token that's a copy of this enchantment.\nYou have hexproof.", undefined, '{0}');
  it('is full', () => expect(full(MASK)).toBe(true));
  it('four players, no teams: nobody is a teammate, so no token is created for anyone; the Mask itself stays', () => {
    const s0 = mpScenario({ defs: [MASK], zones: { p1: { hand: ['Test Mask'] } } });
    const s = driveUntil(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mask', 'hand', 'p1') }), quiet);
    expect(s.zones.battlefield.filter((id) => defOf(s, id) === 'Test Mask').map((id) => s.objects[id]!.controller)).toEqual(['p1']);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.kind === 'token')).toBe(false);
    // the log says why nothing happened, once
    expect(s.log.filter((l) => l.text.includes('has no teammates: this is not a team game')).map((l) => l.text)).toEqual([
      'The ability of Test Mask resolves: Alice has no teammates: this is not a team game, so nothing happens for "each of your teammates".',
    ]);
  });
});
