/**
 * A stops change while a decision is pending (CR 117.3: the stops are only a player's preference): the pending action is re-run from the state it started
 * from with the answers given so far, and that re-run must go the way it went when the answers were given, so the old stops hold up to the pending
 * decision and the new ones from it on.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, legalActions, viewFor } from '../../src/index';
import { answer as mpAnswer, concede, mpConfig } from '../m12/rules/helpers';
import { find, scenario } from './helpers';

const auto = { ownTurn: [], opponentTurn: [], fullControl: false };

describe('stops changed while a decision reached by auto-pass is pending', () => {
  const board = () => scenario(['Hill Giant', 'Grizzly Bears'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Grizzly Bears'] } });

  const toAttackers = () => {
    let s = board();
    for (const p of ['p1', 'p2']) s = applyAction(s, { type: 'setStops', player: p, stops: auto }).state;
    expect(s.turn.step).toBe('main1');
    const r = applyAction(s, { type: 'pass', player: s.pending!.player });
    expect(r.error).toBeUndefined();
    s = r.state;
    expect(s.pending?.kind).toBe('declareAttackers'); // the pass ran on by itself through the beginning of combat
    return s;
  };

  it('turning on full control, then answering the declare-attackers question, works and keeps the new stops', () => {
    let s = toAttackers();
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...auto, fullControl: true } }).state;
    const giant = find(s, 'Hill Giant', 'battlefield');
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: [{ attacker: giant, defender: 'p2' }] } });
    expect(r.error).toBeUndefined();
    expect(r.state.objects[giant]!.tapped).toBe(true);
    expect(r.state.players[0]!.stops.fullControl).toBe(true);
    // the new stops hold from the answer on: full control stops in the declare attackers step
    expect(r.state.turn.step).toBe('declareAttackers');
    expect(r.state.pending).toMatchObject({ kind: 'priority', player: 'p1' });
  });

  it('no attacks after turning on full control works too', () => {
    let s = toAttackers();
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...auto, fullControl: true } }).state;
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: [] } });
    expect(r.error).toBeUndefined();
    expect(r.state.players[0]!.stops.fullControl).toBe(true);
  });

  it('two changes before one answer: the last one holds after the answer', () => {
    let s = toAttackers();
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...auto, fullControl: true } }).state;
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...auto, ownTurn: ['main2'] } }).state;
    const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: [] } });
    expect(r.error).toBeUndefined();
    expect(r.state.players[0]!.stops).toEqual({ ...auto, ownTurn: ['main2'] });
  });

  it('a concession after the change keeps the new stops', () => {
    let s = toAttackers();
    s = applyAction(s, { type: 'setStops', player: 'p2', stops: { ...auto, fullControl: true } }).state;
    const c = applyAction(s, { type: 'concede', player: 'p1' });
    expect(c.error).toBeUndefined();
    expect(c.state.players[1]!.stops.fullControl).toBe(true);
  });
});

describe('stops changed while a cancellable action is pending', () => {
  const cast = () => {
    let s = scenario(['Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Forest', 'Forest'] } });
    const la = legalActions(s, 'p1').find((a) => a.kind === 'cast');
    s = applyAction(s, la!.action).state;
    expect(s.pending?.cancellable).toBe(true);
    return s;
  };

  it('cancelling the action keeps the stops set meanwhile', () => {
    let s = cast();
    s = applyAction(s, { type: 'setStops', player: 'p1', stops: auto }).state;
    const c = applyAction(s, { type: 'cancel', player: 'p1' });
    expect(c.error).toBeUndefined();
    expect(c.state.suspended).toBeNull();
    expect(c.state.players[0]!.stops).toEqual(auto);
  });

  it('the other player, shown the state before the action (CR 734.1), sees their own new stops', () => {
    let s = cast();
    s = applyAction(s, { type: 'setStops', player: 'p2', stops: auto }).state;
    expect(viewFor(s, 'p2').players[1]!.stops).toEqual(auto);
    expect(viewFor(s, 'p1').players[1]!.stops).toEqual(auto);
  });
});

describe('stops changed during the mulligans of a four-player game', () => {
  it('a concession during the mulligans keeps them (the start procedure runs again)', () => {
    const cfg = mpConfig();
    let s = createGame({ ...cfg, options: { ...cfg.options, skipMulligans: false } });
    s = mpAnswer(s, { kind: 'mulligan', keep: true });
    expect(s.pending).toMatchObject({ kind: 'mulligan', player: 'p2' });
    s = applyAction(s, { type: 'setStops', player: 'p2', stops: auto }).state;
    const t = concede(s, 'p3').state;
    expect(t.players[1]!.stops).toEqual(auto);
    expect(t.suspended?.stopsChanged).toHaveLength(1);
    const u = mpAnswer(t, { kind: 'mulligan', keep: true });
    expect(u.players[1]!.stops).toEqual(auto);
  });
});

describe('Full control switched while a question asked during a resolution is open (Telling Time, like the Brainstorm put-back)', () => {
  const toPutBack = (full: boolean) => {
    let s = scenario(['Telling Time', 'Island'], { p1: { hand: ['Telling Time'], battlefield: ['Island', 'Island'], library: ['Island', 'Island', 'Island', 'Island', 'Island'] } });
    for (const p of ['p1', 'p2']) s = applyAction(s, { type: 'setStops', player: p, stops: { ...auto, fullControl: full } }).state;
    const la = legalActions(s, 'p1').find((a) => a.kind === 'cast');
    s = applyAction(s, la!.action).state;
    while (s.pending?.kind === 'payCost') s = applyAction(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } }).state;
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = applyAction(s, { type: 'pass', player: s.pending.player }).state;
    expect(s.pending?.kind).toBe('chooseObjects');
    return s;
  };
  for (const full of [false, true]) {
    it(`Full control ${full ? 'on, switched off' : 'off, switched on'}: the put-back answer works and the new setting holds`, () => {
      let s = toPutBack(full);
      s = applyAction(s, { type: 'setStops', player: 'p1', stops: { ...auto, fullControl: !full } }).state;
      const d = s.pending!;
      if (d.kind !== 'chooseObjects') throw new Error('no question');
      const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) } });
      expect(r.error).toBeUndefined();
      expect(r.state.players[0]!.stops.fullControl).toBe(!full);
    });
  }
});
