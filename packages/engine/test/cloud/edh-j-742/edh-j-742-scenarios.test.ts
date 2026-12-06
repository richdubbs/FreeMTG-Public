/**
 * Commander round edh-j-742: Magar of the Magic Strings played through the engine with a synthetic card (design 6.10).
 *
 *   CR 607.2d, 201.3, 708.2a, 708.3, 613.1f   "{1}{B}{R}: Note the name of target instant or sorcery card in your graveyard and put it onto the battlefield face down. It's a 3/3 creature with
 *                                              "Whenever this creature deals combat damage to a player, you may create a copy of the card with the noted name. You may cast the copy without paying its mana cost"
 *                                              and "If this creature would leave the battlefield, exile it instead of putting it anywhere else.""
 *   CR 707.12, 118.9                           the copy is made in exile and cast without paying its mana cost
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, card, drive, find, full, legal, resolveAll, scenario, lifeOf } from '../r3-cost/support';

const MAGAR = card('Test Magar', 'Legendary Creature — Minotaur Performer', '{0}: Note the name of target instant or sorcery card in your graveyard and put it onto the battlefield face down. It\'s a 3/3 creature with "Whenever this creature deals combat damage to a player, you may create a copy of the card with the noted name. You may cast the copy without paying its mana cost" and "If this creature would leave the battlefield, exile it instead of putting it anywhere else."', '{1}{B}{R}', ['3', '3'], ['B', 'R']);
const TONIC = card('Test Tonic', 'Instant', 'You gain 3 life.', '{W}', undefined, ['W']);
const FIREBALL = card('Test Singe', 'Sorcery', 'Test Singe deals 2 damage to target player.', '{R}', undefined, ['R']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2'], ['G']);
const defs = [MAGAR, TONIC, FIREBALL, BEAR];

const start = (graveyard: string[]): GameState => scenario([], { defs, p1: { graveyard, battlefield: [{ name: 'Test Magar', since: -1 } as never] } });
const downOf = (s: GameState): ObjectId | undefined => s.zones.battlefield.find((id) => s.objects[id]!.faceDown);

/** Activate Magar targeting `name` in the graveyard. */
function note(s0: GameState, name: string): GameState {
  const a = legal(s0, 'p1', 'activate').find((x) => x.object === find(s0, 'Test Magar', 'battlefield', 'p1'))!;
  let s = act(s0, a.action);
  for (let guard = 0; guard < 10 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s0, name, 'graveyard', 'p1') }] });
    else s = drive(s);
  }
  return resolveAll(s);
}

/** p1's next turn but one: the face-down creature (no longer summoning sick) attacks p2 unblocked; the damage trigger is left on the stack for the test. */
function attack(s0: GameState, yes: boolean[], targets: { kind: 'player'; id: 'p2' }[][] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 200 && !(s.turn.number === 3 && s.pending?.kind === 'declareAttackers'); guard++) {
    const d = s.pending!;
    s = d.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : d.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : act(s, { type: 'pass', player: d.player });
  }
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: downOf(s)!, defender: 'p2' }] });
  for (let guard = 0; guard < 60 && s.turn.step !== 'end'; guard++) {
    if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'priority') s = drive(act(s, { type: 'pass', player: s.pending.player }), { yes, targets });
    else s = drive(s, { yes, targets });
  }
  return s;
}

describe('Magar of the Magic Strings', () => {
  it('is fully automated', () => expect(full(MAGAR)).toBe(true));

  it('CR 607.2d, 708.3, 708.2a: the card goes onto the battlefield face down as a nameless 3/3 creature that remembers the name noted', () => {
    const s = note(start(['Test Tonic']), 'Test Tonic');
    const d = downOf(s)!;
    expect(d).toBeDefined();
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Tonic')).toBe(false);
    const c = getChars(s, d);
    expect(c.name).toBe('');
    expect(c.types).toEqual(['Creature']);
    expect([c.power, c.toughness]).toEqual(['3', '3']);
    expect(s.objects[d]!.links!['notedName']!.values).toEqual(['Test Tonic']);
    expect(c.abilities.filter((a) => a.def.kind === 'triggered').length).toBe(1);
  });

  it('CR 707.12, 118.9: when it deals combat damage to a player, you may copy the card with the noted name and cast the copy for free (an instant: you gain 3 life)', () => {
    const s = attack(note(start(['Test Tonic']), 'Test Tonic'), [true]);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(23);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === 'Test Tonic')).toBe(false); // the copy ceased to exist
  });

  it('the negative case: declining the free cast gains nothing', () => {
    const s = attack(note(start(['Test Tonic']), 'Test Tonic'), [false]);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(20);
  });

  it('a sorcery works the same way (the noted name is the sorcery: 2 damage to the target player)', () => {
    const s = attack(note(start(['Test Singe']), 'Test Singe'), [true], [[{ kind: 'player', id: 'p2' }]]);
    expect(lifeOf(s, 'p2')).toBe(15); // 3 combat damage, then 2 from the free copy
  });

  it('CR 614.1a: if the face-down creature would leave the battlefield, it is exiled instead of going to the graveyard', () => {
    let s = note(start(['Test Tonic']), 'Test Tonic');
    const d = downOf(s)!;
    const card0 = s.objects[d]!.defId;
    s = { ...s } as GameState;
    // destroyed by a state-based action: 3 damage marked on a 3/3
    s.objects[d]!.damage = 3;
    s = act(s, { type: 'pass', player: s.pending!.player });
    expect(downOf(s)).toBeUndefined();
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === card0)).toBe(false);
    expect(s.zones.exile.some((id) => s.objects[id]!.defId === card0)).toBe(true);
  });

  it('the negative case: with only a creature card in the graveyard the ability has no legal target (instant or sorcery only)', () => {
    const s0 = start(['Test Bear']);
    expect(legal(s0, 'p1', 'activate').some((x) => x.object === find(s0, 'Test Magar', 'battlefield', 'p1'))).toBe(false);
  });
});
