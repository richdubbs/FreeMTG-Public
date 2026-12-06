/**
 * Designations a creature carries (CR 701.15 goaded, 702.112b renowned, 701.64 harnessed, 701.43 exerted) are shown on the card for both players, with what
 * they mean and when they end (cards/objectStatus.ts#statusLines, board/lasting.ts). Driven with the real engine and real card wordings: Disrupt Decorum,
 * Bloodthirsty Blade, Topan Freeblade, Glorybringer, The Mind Stone.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { statusLines } from '../../src/cards/objectStatus';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Glorybringer', 'Creature — Dragon', 'Flying, haste\nYou may exert this creature as it attacks. When you do, it deals 4 damage to target non-Dragon creature an opponent controls. (An exerted creature won\'t untap during your next untap step.)', ['4', '4']),
  card('Topan Freeblade', 'Creature — Human Soldier', 'Vigilance (Attacking doesn\'t cause this creature to tap.)\nRenown 1 (When this creature deals combat damage to a player, if it isn\'t renowned, put a +1/+1 counter on it and it becomes renowned.)', ['2', '2']),
  card('Disrupt Decorum', 'Sorcery', 'Goad all creatures you don\'t control. (Until your next turn, those creatures attack each combat if able and attack a player other than you if able.)'),
  card('Bloodthirsty Blade', 'Artifact — Equipment', 'Equipped creature gets +2/+0 and is goaded. (It attacks each combat if able and attacks a player other than you if able.)\n{1}: Attach this Equipment to target creature an opponent controls. Activate only as a sorcery.'),
  card('The Mind Stone', 'Legendary Artifact — Infinity Stone', 'Indestructible\n{T}: Add {W}.\n{5}{W}, {T}: Harness The Mind Stone. (Once harnessed, its ∞ ability is active.)\n∞ — At the beginning of your end step, exile up to one other target nonland permanent you control, then return that card to the battlefield under its owner\'s control.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Wall', 'Creature — Wall', '', ['0', '9']),
];
const lines = (v: GameView, id: ObjectId): string[] => statusLines(v, v.objects[id]!).map((l) => l.text);
const rule = (v: GameView, id: ObjectId, key: string): string => statusLines(v, v.objects[id]!).find((l) => l.key === key)?.rule ?? '';

function start(): GameState {
  let s = scenario([], { p1: { battlefield: ['Glorybringer', 'Topan Freeblade', 'Bloodthirsty Blade', 'The Mind Stone'], hand: ['Disrupt Decorum'] }, p2: { battlefield: ['Test Bear', 'Test Wall'] }, defs: DEFS });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  return s;
}
/** Glorybringer (exerted, 4 damage to the Bear) and Topan Freeblade attack Bob, unblocked; the game moves to the second main phase. */
function attack(s: GameState): GameState {
  const bear = find(s, 'Test Bear', 'battlefield', 'p2');
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Glorybringer', 'battlefield', 'p1'), defender: 'p2' }, { attacker: find(s, 'Topan Freeblade', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
  for (let i = 0; i < 40 && s.turn.step !== 'main2'; i++) {
    const d = s.pending!;
    if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as { options: ObjectId[] }).options } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } as DecisionAnswer);
    else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
    else s = pass(s);
  }
  return s;
}

describe('designations on creatures, for both players', () => {
  it('CR 701.15a-b: a creature goaded by Disrupt Decorum says by whom, what it must do and until when', () => {
    let s = attack(start());
    s = act(s, legal(s, 'p1').find((a) => a.label.includes('Disrupt Decorum'))!.action);
    for (let i = 0; i < 5 && s.zones.stack.length > 0; i++) s = pass(s);
    const wall = find(s, 'Test Wall', 'battlefield', 'p2');
    const mine = viewFor(s, 'p1');
    const theirs = viewFor(s, 'p2');
    expect(lines(mine, wall)).toContain('Goaded by you');
    expect(lines(theirs, wall)).toContain('Goaded by Alice');
    expect(rule(theirs, wall, 'goaded')).toBe('CR 701.15b: it attacks each combat if able, and attacks a player other than Alice if able; until Alice\'s next turn');
    expect(rule(mine, wall, 'goaded')).toContain('until your next turn');
    render(<GameBoard view={theirs} />);
    expect(screen.getAllByText('Goaded by Alice').length).toBeGreaterThan(0);
  });
  it('CR 701.15a, 301.5: a creature wearing Bloodthirsty Blade is goaded for as long as the Equipment is on it', () => {
    let s = start();
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const blade = find(s, 'Bloodthirsty Blade', 'battlefield', 'p1');
    expect(lines(viewFor(s, 'p2'), bear)).not.toContain('Goaded by Alice');
    // attached as its "{1}: Attach this Equipment to target creature an opponent controls" would
    s = { ...s, objects: { ...s.objects, [blade]: { ...s.objects[blade]!, attachedTo: bear } } };
    const theirs = viewFor(s, 'p2');
    expect(lines(theirs, bear)).toContain('Goaded by Alice');
    expect(rule(theirs, bear, 'goaded')).toContain('while the effect that goads it applies');
    expect(lines(viewFor(s, 'p1'), bear)).toContain('Goaded by you');
  });
  it('CR 702.112b: Topan Freeblade is marked renowned after its combat damage to a player', () => {
    const s = attack(start());
    const topan = find(s, 'Topan Freeblade', 'battlefield', 'p1');
    expect(s.objects[topan]!.renowned).toBe(true);
    expect(lines(viewFor(s, 'p1'), topan)).toContain('Renowned');
    expect(lines(viewFor(s, 'p2'), topan)).toContain('Renowned');
  });
  it('CR 701.43a: the exerted Glorybringer says it won\'t untap during its controller\'s next untap step, for both players', () => {
    const s = attack(start());
    const g = find(s, 'Glorybringer', 'battlefield', 'p1');
    for (const p of ['p1', 'p2']) {
      const v = viewFor(s, p);
      expect(lastingMarkers(v, v.objects[g]!).map((m) => m.text)).toContain('Doesn\'t untap during its untap step until its controller\'s next untap step (Glorybringer)');
    }
  });
  it('CR 701.64: a harnessed Infinity Stone is marked harnessed', () => {
    let s = start();
    const stone = find(s, 'The Mind Stone', 'battlefield', 'p1');
    expect(lines(viewFor(s, 'p2'), stone)).not.toContain('Harnessed');
    // the designation its "Harness The Mind Stone" ability gives
    s = { ...s, objects: { ...s.objects, [stone]: { ...s.objects[stone]!, harnessed: true } } };
    expect(lines(viewFor(s, 'p1'), stone)).toContain('Harnessed');
    expect(lines(viewFor(s, 'p2'), stone)).toContain('Harnessed');
  });
});
