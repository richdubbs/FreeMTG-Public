/**
 * Added phases and waiting skips are shown before and while they happen, with the real engine and real card wordings:
 * - Relentless Assault (CR 500.8, 505.1): "After this main phase, there is an additional combat phase followed by an additional main phase." The phase bar
 *   says what is still to come this turn, and the second combat and third main phase are named as such.
 * - Fatigue (CR 614.10): "Target player skips their next draw step." The target's panel shows the skip until it happens.
 * - Time Walk (CR 500.7): "Take an extra turn after this one." The queued and the current extra turn are named.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { playerSkipMarkers } from '../../src/board/lasting';
import { addedPhaseNote } from '../../src/board/PhaseBar';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Relentless Assault', 'Sorcery', 'Untap all creatures that attacked this turn. After this main phase, there is an additional combat phase followed by an additional main phase.'),
  card('Fatigue', 'Sorcery', 'Target player skips their next draw step.'),
  card('Time Walk', 'Sorcery', 'Take an extra turn after this one.'),
  card('Savor the Moment', 'Sorcery', 'Take an extra turn after this one. Skip the untap step of that turn.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function cast(s: GameState, name: string, target?: 'p1' | 'p2'): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: target! }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${s.pending.kind}`);
  }
  for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
function until(s: GameState, ok: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 200 && !ok(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
    else s = pass(s);
  }
  expect(ok(s)).toBe(true);
  return s;
}
const start = (hand: string[]): GameState => until(scenario([], { p1: { hand, battlefield: ['Test Bear'] }, defs: DEFS }), (s) => s.turn.step === 'main1' && s.pending?.kind === 'priority');

describe('added combat and main phases (Relentless Assault)', () => {
  it('CR 500.8: what is still to come is shown once the spell resolves, then the second combat and third main phase are named', () => {
    let s = start(['Relentless Assault']);
    s = until(s, (x) => x.turn.step === 'main2' && x.pending?.kind === 'priority');
    expect(addedPhaseNote(viewFor(s, 'p2'))).toBeNull();
    s = cast(s, 'Relentless Assault');
    for (const p of ['p1', 'p2'] as const) expect(addedPhaseNote(viewFor(s, p))).toEqual({ now: null, next: 'Still this turn: an additional combat phase and an additional main phase' });
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByText('Still this turn: an additional combat phase and an additional main phase')).toBeTruthy();
    s = until(s, (x) => x.turn.step === 'beginCombat');
    expect(addedPhaseNote(viewFor(s, 'p2'))).toEqual({ now: 'Second combat of the turn', next: 'Still this turn: an additional main phase' });
    s = until(s, (x) => x.turn.step === 'main2' && (x.turn.mains ?? 0) === 3);
    expect(addedPhaseNote(viewFor(s, 'p1'))).toEqual({ now: 'Third main phase of the turn', next: null });
  });
  it('a turn with one combat has no note', () => {
    let s = start([]);
    s = until(s, (x) => x.turn.step === 'beginCombat');
    expect(addedPhaseNote(viewFor(s, 'p1'))).toBeNull();
  });
});

describe('a waiting skip (Fatigue)', () => {
  it('CR 614.10: the target sees "You skip your next draw step", the caster sees it on the target\'s panel, and it goes once the step is skipped', () => {
    let s = start(['Fatigue']);
    s = cast(s, 'Fatigue', 'p2');
    expect(playerSkipMarkers(viewFor(s, 'p2'), 'p2').map((m) => m.text)).toEqual(['You skip your next draw step (Fatigue)']);
    expect(playerSkipMarkers(viewFor(s, 'p1'), 'p2').map((m) => m.text)).toEqual(['Skips their next draw step (Fatigue)']);
    expect(playerSkipMarkers(viewFor(s, 'p1'), 'p1')).toEqual([]);
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByText('Skips their next draw step (Fatigue)').length).toBeGreaterThan(0);
    s = until(s, (x) => x.turn.number === 2 && x.turn.step === 'main1');
    expect(s.log.some((l) => l.text === 'Bob skips the draw step (Fatigue).')).toBe(true);
    expect(playerSkipMarkers(viewFor(s, 'p2'), 'p2')).toEqual([]);
  });
});

describe('extra turns (Time Walk)', () => {
  it('CR 500.7: the queued extra turn and the extra turn itself are named on the phase bar', () => {
    let s = start(['Time Walk']);
    s = cast(s, 'Time Walk');
    const { unmount } = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByText('Extra turn next: Alice')).toBeTruthy();
    unmount();
    s = until(s, (x) => x.turn.number === 2 && x.turn.step === 'main1');
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByText('Turn 2: Alice (extra turn)')).toBeTruthy();
  });
});

describe('extra turns without an untap step (Savor the Moment)', () => {
  it('CR 500.7, 502.1: the phase bar says which queued extra turn has no untap step, the newest first', () => {
    let s = start(['Savor the Moment', 'Time Walk']);
    s = cast(s, 'Savor the Moment');
    let r = render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getByText('Extra turn next: you (no untap step)')).toBeTruthy();
    r.unmount();
    s = cast(s, 'Time Walk');
    r = render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getByText('Extra turns next: Alice, then Alice (no untap step)')).toBeTruthy();
    r.unmount();
  });
});
