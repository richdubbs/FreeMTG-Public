/**
 * CR 104.3a, 800.4a: a concession takes effect at the moment it is made. What already happened in the action that is waiting for a decision (a spell that
 * resolved, a creature that died, an attack that was declared) stays; only what still needs the player who left is ended or asked again.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, replayedEvents, type Action, type GameState } from '../../../src/index';
import { act, answer, concede, find, lifeOf, logHas, mpScenario, playerOf } from './helpers';
import { card } from '../../cloud/cmd3/helpers';

const TREASON = card('Test Treason', 'Sorcery', 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.', undefined, '{R}');
const names = (s: GameState, ids: readonly string[]) => ids.map((id) => s.defs[s.objects[id]!.defId]!.name);

/** Alice casts Lightning Bolt at Bob's Blood Artist; nobody has full control, so the cast's run goes on to Blood Artist's trigger asking Bob for a target. */
function boltTheArtist(): GameState {
  let s = mpScenario({ cards: ['Lightning Bolt', 'Mountain', 'Blood Artist'], autoPass: ['p1', 'p2', 'p3', 'p4'],
    zones: { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] }, p2: { battlefield: ['Blood Artist'] } } });
  const artist = find(s, 'Blood Artist', 'battlefield', 'p2');
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: artist }] });
  if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  expect(s.pending).toMatchObject({ kind: 'chooseTargets', player: 'p2' });
  expect(s.suspended?.action.type).toBe('cast');
  return s;
}

describe('CR 104.3a, 800.4a: a concession while a decision is pending keeps what already resolved', () => {
  it('Carol concedes while Bob chooses the target of Blood Artist\'s trigger: the Bolt stays resolved, Blood Artist stays dead, Bob is still asked', () => {
    const s = boltTheArtist();
    const t = concede(s, 'p3').state;
    expect(playerOf(t, 'p3').left).toBeDefined();
    expect(names(t, t.zones.graveyard['p1']!)).toContain('Lightning Bolt');
    expect(names(t, t.zones.graveyard['p2']!)).toContain('Blood Artist');
    expect(names(t, t.zones.battlefield)).not.toContain('Blood Artist');
    expect(logHas(t, /taken back/)).toBe(false);
    expect(t.pending).toMatchObject({ kind: 'chooseTargets', player: 'p2' });
    const u = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p4' }] }); // nobody has full control: it resolves
    expect([lifeOf(u, 'p4'), lifeOf(u, 'p2')]).toEqual([19, 21]);
  });

  it('Alice, who cast the Bolt, concedes while Bob chooses: the Bolt stays resolved (her card leaves with her), Bob\'s trigger still goes on the stack', () => {
    const s = boltTheArtist();
    const t = concede(s, 'p1').state;
    expect(playerOf(t, 'p1').left).toBeDefined();
    expect(names(t, t.zones.graveyard['p2']!)).toContain('Blood Artist');
    expect(logHas(t, /taken back/)).toBe(false);
    expect(t.pending).toMatchObject({ kind: 'chooseTargets', player: 'p2' });
    const legal = JSON.stringify(t.pending);
    expect(legal).not.toMatch(/"p1"/); // CR 800.4a: Alice is no longer a player to target (unverified)
    const u = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p3' }] });
    expect([lifeOf(u, 'p3'), lifeOf(u, 'p2')]).toEqual([19, 21]);
  });

  it('Bob, the trigger\'s controller, concedes while choosing its target: the Bolt stays resolved, the trigger leaves with Bob', () => {
    const s = boltTheArtist();
    const t = concede(s, 'p2').state;
    expect(playerOf(t, 'p2').left).toBeDefined();
    expect(names(t, t.zones.graveyard['p1']!)).toContain('Lightning Bolt');
    expect(t.zones.hand['p1']).toEqual([]);
    expect(t.zones.stack).toEqual([]);
    expect(t.pending).toMatchObject({ kind: 'priority' });
    expect(logHas(t, /taken back/)).toBe(false);
  });

  it('Alice steals Bob\'s Grizzly Bears and attacks Carol; Bob concedes while Carol declares blockers: the resolved spell and the attack stay', () => {
    let s = mpScenario({ players: 3, cards: ['Grizzly Bears', 'Mountain'], defs: [TREASON], autoPass: ['p1', 'p2', 'p3'],
      zones: { p1: { hand: ['Test Treason'], battlefield: ['Mountain'] }, p2: { battlefield: ['Grizzly Bears'] }, p3: { battlefield: ['Grizzly Bears'] } } });
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Treason', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p3' }] });
    expect(s.pending).toMatchObject({ kind: 'declareBlockers', player: 'p3' });
    expect(s.suspended?.action.type).toBe('cast');
    const t = concede(s, 'p2').state;
    expect(playerOf(t, 'p2').left).toBeDefined();
    expect(names(t, t.zones.hand['p1']!)).not.toContain('Test Treason');
    expect(names(t, t.zones.graveyard['p1']!)).toContain('Test Treason');
    expect(t.turn.number).toBe(2); // nobody has full control: no blockers, the combat ends, Carol's turn begins
    expect(t.objects[find(t, 'Mountain', 'battlefield', 'p1')]!.tapped).toBe(true);
    expect(logHas(t, /taken back/)).toBe(false);
    expect(t.objects[bears]).toBeUndefined(); // CR 800.4a, 506.4: Bob's Bears left the game and so left combat
  });
});

const EDICT_A = card('Test Edict A', 'Instant', 'Each player sacrifices a creature.');
const EDICT_B = card('Test Edict B', 'Instant', 'Each player sacrifices a creature.');

describe('CR 104.3a, 800.4a: what is asked again after a concession', () => {
  it('Carol\'s choice for Bob\'s edict (it left with Bob unresolved) is not used for Alice\'s edict: Carol is asked again', () => {
    let s = mpScenario({ cards: ['Grizzly Bears', 'Llanowar Elves'], defs: [EDICT_A, EDICT_B], autoPass: ['p1', 'p2', 'p3', 'p4'],
      zones: { p1: { hand: ['Test Edict A'] }, p2: { hand: ['Test Edict B'] }, p3: { battlefield: ['Grizzly Bears', 'Llanowar Elves'] }, p4: { battlefield: ['Grizzly Bears', 'Llanowar Elves'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Edict A', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Test Edict B', 'hand', 'p2') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p3' });
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Llanowar Elves', 'battlefield', 'p3')] });
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p4' });
    const t = concede(s, 'p2').state;
    expect(playerOf(t, 'p2').left).toBeDefined();
    expect(t.pending).toMatchObject({ kind: 'chooseObjects', player: 'p3' });
  });

  it('a second concession while the first one\'s game goes on keeps what happened after the first (the drain, the attack)', () => {
    let s = mpScenario({ cards: ['Lightning Bolt', 'Mountain', 'Blood Artist', 'Grizzly Bears'], autoPass: ['p1', 'p2', 'p3', 'p4'],
      zones: { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Grizzly Bears'] }, p2: { battlefield: ['Blood Artist', 'Grizzly Bears'] } } });
    const artist = find(s, 'Blood Artist', 'battlefield', 'p2');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: artist }] });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = concede(s, 'p3').state;
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p4' }] });
    expect(lifeOf(s, 'p2')).toBe(21);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bears, defender: 'p2' }] });
    expect(s.pending).toMatchObject({ kind: 'declareBlockers', player: 'p2' });
    const t = concede(s, 'p4').state;
    expect(playerOf(t, 'p4').left).toBeDefined();
    expect(lifeOf(t, 'p2')).toBe(21);
    expect(t.pending).toMatchObject({ kind: 'declareBlockers', player: 'p2' });
    expect(t.combat?.attackers.map((a) => a.id)).toEqual([bears]);
  });

  it('the next answer after a concession does not send the leave events again', () => {
    const t = concede(boltTheArtist(), 'p3').state;
    const action: Action = { type: 'answer', player: 'p2', decisionId: t.pending!.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p4' }] } };
    const r = applyAction(t, action);
    expect(r.events.slice(replayedEvents(t, action, 'p2')).filter((e) => e.type === 'playerLeft')).toHaveLength(0);
  });
});
