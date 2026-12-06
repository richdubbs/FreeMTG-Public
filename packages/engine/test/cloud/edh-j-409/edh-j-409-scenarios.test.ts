/**
 * Round edh-j-409: the behaviour it added, played through the engine with synthetic cards (invented names, design 6.10).
 *
 *   CR 118.3, 400.7j, 201.2, 607.2a, 701.6a  "{2}, {T}, Put a card exiled with ~ into its owner's graveyard: Counter target spell if it has the same name as that card." (Jester's Scepter):
 *      the cost moves one card of the object's linked exile set into its owner's graveyard; "that card" is that card (ObjRef costMoved); the spell is countered only when its name is the card's name
 *      (cites from memory, unverified)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, find, legal, life, pass, put, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const SCEPTER = card('Test Name Warden', 'Artifact', "When ~ enters, exile the top five cards of target player's library face down. You may look at those cards for as long as they remain exiled.\n{2}, {T}, Put a card exiled with ~ into its owner's graveyard: Counter target spell if it has the same name as that card.", undefined, '{3}');
const ECHO = card('Test Echo Spell', 'Instant', 'You gain 3 life.');
const OTHER = card('Test Other Spell', 'Instant', 'You gain 5 life.');

const toTop = (s: GameState, owner: string, name: string): ObjectId => {
  const id = put(s, owner, 'library', name);
  const lib = s.zones.library[owner]!;
  lib.splice(lib.indexOf(id), 1);
  lib.unshift(id);
  return id;
};
const p2: TargetChoice = { kind: 'player', id: 'p2' };

/** p1 casts the Warden (exiling p2's top five: two named cards among them), resolves it, then casts the spell `cast` and answers with the Warden's ability. */
function play(cast: string, pickExiled: string, mountains = 5): { s: GameState; echoStack: ObjectId } {
  const s0 = scenario(['Mountain'], { defs: [SCEPTER, ECHO, OTHER], p1: { hand: ['Test Name Warden', 'Test Echo Spell', 'Test Other Spell'], battlefield: Array(mountains).fill('Mountain') as string[] } });
  s0.zones.library['p2'] = [];
  for (const n of ['Plains', 'Plains', 'Plains', 'Test Other Spell', 'Test Echo Spell']) toTop(s0, 'p2', n);
  let s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Name Warden', 'hand', 'p1') }), { targets: [p2] });
  for (let i = 0; i < 6 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) s = settle(s.pending?.kind === 'priority' ? pass(s) : s, { targets: [p2] });
  expect(s.zones.stack).toHaveLength(0);
  expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p2')).toHaveLength(5);
  s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, cast, 'hand', 'p1') }));
  const spell = s.zones.stack[0]!;
  const a = legal(s, 'p1', 'activate').find((x) => /exiled with/i.test(x.label));
  expect(a, JSON.stringify(legal(s, 'p1', 'activate').map((x) => x.label))).toBeDefined();
  const exiled = s.zones.exile.filter((id) => s.objects[id]!.owner === 'p2' && s.defs[s.objects[id]!.defId]!.name === pickExiled)[0]!;
  s = settle(act(s, a!.action), { objects: [exiled], targets: [{ kind: 'object', id: spell }] });
  return { s, echoStack: spell };
}
const resolveStack = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = settle(pass(s)); return s; };
const inGy = (s: GameState, owner: string, n: string): boolean => s.zones.graveyard[owner]!.some((id) => s.defs[s.objects[id]!.defId]!.name === n);

describe('CR 118.3, 201.2, 701.6a: "Put a card exiled with ~ into its owner\'s graveyard: Counter target spell if it has the same name as that card."', () => {
  it('the card is fully automated', () => {
    expect(full(SCEPTER), JSON.stringify(SCEPTER.automation)).toBe(true);
  });
  it('putting the exiled card with the spell\'s name into the graveyard counters the spell', () => {
    const { s: s1 } = play('Test Echo Spell', 'Test Echo Spell');
    expect(inGy(s1, 'p2', 'Test Echo Spell')).toBe(true); // the cost: the card went to its OWNER'S graveyard
    const s = resolveStack(s1);
    expect(inGy(s, 'p1', 'Test Echo Spell')).toBe(true); // countered: the spell is in its owner's graveyard
    expect(life(s, 'p1')).toBe(20); // starting life 20, no life gained
  });
  it('negative: a card with another name is moved, and the spell is not countered', () => {
    const { s: s1 } = play('Test Echo Spell', 'Test Other Spell');
    expect(inGy(s1, 'p2', 'Test Other Spell')).toBe(true);
    const s = resolveStack(s1);
    expect(life(s, 'p1')).toBe(23); // Echo resolved: +3
  });
  it('negative: a spell whose name matches no exiled card is not countered whichever exiled card is put away', () => {
    const { s: s1 } = play('Test Other Spell', 'Test Echo Spell');
    const s = resolveStack(s1);
    expect(life(s, 'p1')).toBe(25); // Other resolved: +5
  });
  it('negative: with no card exiled with it, the ability has no legal cost', () => {
    const s0 = scenario(['Mountain'], { defs: [SCEPTER, ECHO], p1: { battlefield: ['Test Name Warden', 'Mountain', 'Mountain'], hand: ['Test Echo Spell'] } });
    const s = settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Echo Spell', 'hand', 'p1') }));
    expect(legal(s, 'p1', 'activate').some((x) => /exiled with/i.test(x.label))).toBe(false);
  });
  it('fail closed: "that card" with no cost that moved a card stays manual, and a cost that moves a card of another kind names nothing', () => {
    expect(full(card('Test Bare Counter', 'Instant', 'Counter target spell if it has the same name as that card.'))).toBe(false);
    const other = card('Test Hand Cost', 'Artifact', '{2}, {T}, Put a card from your hand on top of your library: Counter target spell if it has the same name as that card.', undefined, '{1}');
    expect(full(other)).toBe(false);
  });
});
