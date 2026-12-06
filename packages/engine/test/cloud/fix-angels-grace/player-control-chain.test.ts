/**
 * Controlling a player who controls another player (CR 724.5, 724.8, 724.9), and the log lines of player control (CR 724.1, 724.1a, 800.4a).
 *
 *   CR 724.5, 724.8   the controller makes every decision of the controlled player, including the ones that player makes as the controller of a third
 *                     player: the chain of controllers is followed
 *   loops             Alice controls Carol's turn and Carol, played by Alice, takes control of Alice: the oldest effect of the loop is Alice's, so Alice
 *                     decides for both
 *   CR 724.1a         of two effects on one player, only the newest works: the turn-start line names it alone
 *   CR 800.4a         a controller who leaves the game: the older effect's controller decides from then on, and the log says so; no later line names the
 *                     player who left
 */
import { describe, expect, it } from 'vitest';
import { controllerOfPlayer, mayActAs, withDecider, type Decision, type GameState, type PlayerControlRec } from '../../../src/index';
import { act, answer, concede, mpScenario } from '../../m12/rules/helpers';
import { find } from '../../m3/scenario';
import { card } from '../r3-cost/support';
import { settle } from '../cmd3/helpers';

const rec = (id: string, controller: string, player: string, timestamp: number, during: PlayerControlRec['during'] = 'turn'): PlayerControlRec =>
  ({ id, controller, player, during, timestamp, active: true, sourceName: id });
const players = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }, { id: 'p4' }] as GameState['players'];
const priority = (player: string): Decision => ({ id: 'd1', kind: 'priority', player } as Decision);

describe('CR 724.5, 724.8: control of a controlling player reaches the players they control', () => {
  it('Alice controls Carol, Carol (by Word of Command) controls Alice: Alice decides for both, never Carol\'s seat', () => {
    const st = { players, playerControl: [rec('mindslaver', 'p1', 'p3', 5), rec('word', 'p3', 'p1', 9, 'resolving')] };
    expect(controllerOfPlayer(st, 'p1')).toBe('p1');
    expect(controllerOfPlayer(st, 'p3')).toBe('p1');
    expect(withDecider(st, priority('p1')).decidedBy).toBeUndefined();
    const pass = { type: 'pass', player: 'p1' } as const;
    expect(mayActAs(st, 'p3', pass)).toBe(false);
    expect(mayActAs(st, 'p1', pass)).toBe(true);
  });

  it('Dan controls Carol, Carol controls Bob: Bob\'s decisions are Dan\'s', () => {
    const st = { players, playerControl: [rec('a', 'p4', 'p3', 5), rec('b', 'p3', 'p2', 9, 'resolving')] };
    expect(controllerOfPlayer(st, 'p2')).toBe('p4');
    expect(withDecider(st, priority('p2')).decidedBy).toBe('p4');
    expect(mayActAs(st, 'p3', { type: 'pass', player: 'p2' })).toBe(false);
    expect(mayActAs(st, 'p4', { type: 'pass', player: 'p2' })).toBe(true);
  });

  it('one level only when the controller is not controlled (the old behaviour is kept)', () => {
    const st = { players, playerControl: [rec('a', 'p3', 'p2', 5)] };
    expect(controllerOfPlayer(st, 'p2')).toBe('p3');
    expect(controllerOfPlayer(st, 'p3')).toBe('p3');
  });

  it('a loop the asked player is not part of: Bob controls Carol (older), Carol controls Bob, Bob controls Alice: Bob decides for all three', () => {
    const st = { players, playerControl: [rec('a', 'p2', 'p3', 5), rec('b', 'p3', 'p2', 6), rec('c', 'p2', 'p1', 7)] };
    expect(controllerOfPlayer(st, 'p1')).toBe('p2');
    expect(controllerOfPlayer(st, 'p2')).toBe('p2');
    expect(controllerOfPlayer(st, 'p3')).toBe('p2');
  });
});

/** Pass (no attackers) until `stop` holds. */
function until(s: GameState, stop: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 400 && !stop(s); i++) {
    const d = s.pending!;
    if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else s = settle(s);
  }
  if (!stop(s)) throw new Error('until: never');
  return s;
}

describe('the log lines of player control (CR 724.1, 724.1a, 800.4a)', () => {
  function twoOnBob(): GameState {
    // Alice's effect, then Dan's (newer) on Bob's next turn
    return mpScenario({ setup: (s) => { s.playerControl = [
      { id: 'pcA', controller: 'p1', player: 'p2', during: 'turn', timestamp: 5, sourceName: 'Mindslaver' },
      { id: 'pcD', controller: 'p4', player: 'p2', during: 'turn', timestamp: 9, sourceName: 'Sorin Markov' },
    ]; } });
  }
  const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);

  it('the turn starts with one line, for the effect that works (the newest)', () => {
    const s = until(twoOnBob(), (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1');
    const lines = texts(s).filter((l) => /controls Bob during this turn/.test(l));
    expect(lines).toEqual(['Dan controls Bob during this turn (Sorin Markov).']);
    expect(s.pending?.decidedBy).toBe('p4');
  });

  it('Dan concedes: the log says Alice now controls Bob; at the next turn only Alice\'s effect "no longer controls", nothing about Dan', () => {
    let s = until(twoOnBob(), (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1');
    const at = s.log.length;
    s = act(s, { type: 'concede', player: 'p4' });
    expect(texts(s, at)).toContain('Alice now controls Bob (Mindslaver): Dan left the game.');
    expect(s.pending?.decidedBy).toBe('p1');
    const at2 = s.log.length;
    s = until(s, (x) => x.turn.activePlayer !== 'p2');
    const later = texts(s, at2).filter((l) => /no longer controls/.test(l));
    expect(later).toEqual(['Alice no longer controls Bob (Mindslaver).']);
  });

  it('the only controller concedes: Bob makes his own decisions again, and the log says so', () => {
    let s = mpScenario({ setup: (x) => { x.playerControl = [{ id: 'pcD', controller: 'p4', player: 'p2', during: 'turn', timestamp: 9, sourceName: 'Mindslaver' }]; } });
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main1');
    const at = s.log.length;
    s = act(s, { type: 'concede', player: 'p4' });
    expect(texts(s, at)).toContain('Bob makes their own decisions again: Dan left the game.');
    expect(s.pending?.decidedBy).toBeUndefined();
    expect(s.playerControl).toBeUndefined();
    const at2 = s.log.length;
    s = until(s, (x) => x.turn.activePlayer !== 'p2');
    expect(texts(s, at2).filter((l) => /no longer controls/.test(l))).toEqual([]);
  });
});

describe('CR 800.4a: only the control ends when its controller leaves', () => {
  const ECHO = card('Test Promised Echo', 'Sorcery', "You gain control of target opponent during that player's next turn. After that turn, that player takes an extra turn.");
  it('the controller concedes during the controlled turn: the turn is the player\'s own again, and the extra turn after it still comes', () => {
    let s = mpScenario({ players: 3, defs: [ECHO], zones: { p1: { hand: ['Test Promised Echo'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Promised Echo', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    s = until(s, (x) => x.turn.number === 2 && x.turn.step === 'main1' && x.pending?.kind === 'priority');
    expect(s.pending?.decidedBy).toBe('p1');
    s = concede(s, 'p1').state;
    expect(s.pending?.decidedBy).toBeUndefined();
    const next = until(s, (x) => x.turn.number === 3);
    expect(next.turn.activePlayer).toBe('p2');
    expect(next.turn.extra).toBe(true);
  });

  it('a player in the middle of a chain leaves: the line names that player, not the one who decided', () => {
    let s = mpScenario({});
    s = { ...s, playerControl: [
      { id: 'pcB', controller: 'p2', player: 'p3', during: 'resolving', stack: 'x', timestamp: 5, active: true, sourceName: 'Word A' },
      { id: 'pcC', controller: 'p3', player: 'p1', during: 'resolving', stack: 'y', timestamp: 9, active: true, sourceName: 'Word B' },
    ] } as GameState;
    const at = s.log.length;
    s = act(s, { type: 'concede', player: 'p3' });
    const lines = s.log.slice(at).map((l) => l.text).filter((l) => /decisions again|now controls/.test(l));
    expect(lines).toEqual(['Alice makes their own decisions again: Carol left the game.']);
  });
});
