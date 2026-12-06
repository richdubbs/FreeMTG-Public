/**
 * Owner and controller in the log and the card zoom: taking a creature says whose card it still is ("Alice now controls Test Bear (owned by Bob)."), a
 * borrowed card that dies or is sacrificed says it goes to its owner's graveyard (CR 400.3), and the zoom of a creature taken until end of turn says so as
 * text. Driven with the real engine.
 */
import { act as flushAct, fireEvent, render, screen, within } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Control Magic', 'Enchantment — Aura', 'Enchant creature\nYou control enchanted creature.'),
  card('Act of Treason', 'Sorcery', 'Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.'),
  card('Donate', 'Sorcery', 'Target player gains control of target permanent you control.'),
  card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.'),
  card('Test Altar', 'Artifact', 'Sacrifice a creature: You gain 1 life.'),
  card('Test Edict', 'Sorcery', 'Target player sacrifices a creature.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Ox', 'Creature — Ox', '', ['1', '1']),
];

let picks: { kind: 'object' | 'player'; id: string }[][] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: picks.shift()! } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function cast(s: GameState, id: ObjectId, targets: { kind: 'object' | 'player'; id: string }[][] = []): GameState {
  picks = targets;
  s = settle(act(s, { type: 'cast', player: 'p1', card: id }));
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
const obj = (id: string) => ({ kind: 'object' as const, id });
const player = (id: string) => ({ kind: 'player' as const, id });
const linesAfter = (s: GameState, at: number): string[] => s.log.slice(at).map((l) => l.text);

describe('owner and controller in the log and the zoom', () => {
  it('Control Magic: "now controls ... (owned by Bob)"; Bolted, it "goes to its owner\'s graveyard (Bob)"', () => {
    let s = scenario([], { p1: { hand: ['Control Magic', 'Test Bolt'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    let at = s.log.length;
    s = cast(s, find(s, 'Control Magic', 'hand', 'p1'), [[obj(bear)]]);
    expect(linesAfter(s, at)).toContain('Alice now controls Test Bear (owned by Bob).');
    at = s.log.length;
    s = cast(s, find(s, 'Test Bolt', 'hand', 'p1'), [[obj(bear)]]);
    expect(linesAfter(s, at)).toContain("Test Bear is destroyed (lethal damage from Test Bolt). It goes to its owner's graveyard (Bob).");
    expect(s.zones.graveyard.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bear');
  });

  it('a card its owner controls dies with no owner words; Donate names the new controller and the owner', () => {
    let s = scenario([], { p1: { hand: ['Test Bolt', 'Donate'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    let at = s.log.length;
    s = cast(s, find(s, 'Test Bolt', 'hand', 'p1'), [[obj(find(s, 'Test Bear', 'battlefield', 'p2'))]]);
    expect(linesAfter(s, at)).toContain('Test Bear is destroyed (lethal damage from Test Bolt).');
    at = s.log.length;
    s = cast(s, find(s, 'Donate', 'hand', 'p1'), [[player('p2')], [obj(find(s, 'Test Ox', 'battlefield', 'p1'))]]);
    expect(linesAfter(s, at)).toContain('Bob now controls Test Ox (owned by Alice).');
  });

  it('a borrowed creature sacrificed by an effect goes to its owner\'s graveyard, and the log says so', () => {
    let s = scenario([], { p1: { hand: ['Control Magic', 'Test Edict'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = cast(s, find(s, 'Control Magic', 'hand', 'p1'), [[obj(bear)]]);
    const at = s.log.length;
    s = cast(s, find(s, 'Test Edict', 'hand', 'p1'), [[player('p1')]]);
    expect(linesAfter(s, at)).toContain("Test Edict resolves: Alice sacrifices Test Bear. It goes to its owner's graveyard (Bob).");
    expect(s.zones.graveyard.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bear');
  });

  it('Act of Treason, then sacrificed to pay a cost: the log says it goes to its owner\'s graveyard', () => {
    let s = scenario([], { p1: { hand: ['Act of Treason'], battlefield: ['Test Altar'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = cast(s, find(s, 'Act of Treason', 'hand', 'p1'), [[obj(bear)]]);
    const at = s.log.length;
    s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Altar', 'battlefield', 'p1'), ability: 'p:0:0' });
    for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d = s.pending;
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [bear] } as DecisionAnswer);
      else throw new Error(`unexpected decision ${d.kind}`);
    }
    expect(linesAfter(s, at).some((l) => /sacrifices Test Bear .*It goes to its owner's graveyard \(Bob\)\./.test(l))).toBe(true);
    expect(s.zones.graveyard.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bear');
  });

  it('Act of Treason: the zoom of the borrowed creature says, as text, that control changed until end of turn and whose card it is', async () => {
    let s = scenario([], { p1: { hand: ['Act of Treason'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = cast(s, find(s, 'Act of Treason', 'hand', 'p1'), [[obj(bear)]]);
    expect(s.objects[bear]!.controller).toBe('p1');
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    await flushAct(() => Promise.resolve());
    const el = container.querySelector<HTMLElement>(`.board-main .board-card[data-object-id="${bear}"]`)!;
    fireEvent.mouseEnter(el);
    const zoom = screen.getByLabelText('Card zoom');
    expect(within(zoom).getByText(/Control changed until end of turn \(Act of Treason\)/)).toBeTruthy();
    expect(within(zoom).getByText('Owned by Bob')).toBeTruthy();
  });
});
