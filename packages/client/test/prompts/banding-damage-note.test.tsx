/**
 * Banding (CR 702.22j-k): the player whose banding creature fights a creature divides that creature's combat damage, not its controller. The damage screen
 * says so, so a player who is suddenly asked to assign the opponent's creature's damage knows why; a plain assignment of your own creature's damage says
 * nothing about banding.
 */
import { render } from '@testing-library/react';
import { compileCard, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { answer, find, pass, scenario, StateConnection } from './harness';

const BANDING =
  "Banding (Any creatures with banding, and up to one without, can attack in a band. Bands are blocked as a group. If any creatures with banding you control are blocking or being blocked by a creature, you divide that creature's combat damage, not its controller, among any of the creatures it's being blocked by or is blocking.)";
function creature(name: string, cost: string, text: string, pt: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: 'Creature — Human Soldier', oracle_text: text, colors: ['W'], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const HERO = creature('Benalish Hero', '{W}', BANDING, ['1', '1']);
const PEGASUS = creature('Mesa Pegasus', '{1}{W}', `Flying\n${BANDING}`, ['1', '1']);

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}
function show(s: GameState) {
  const conn = new StateConnection(s);
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
}
function toKind(s: GameState, kind: string): GameState {
  for (let i = 0; i < 80 && s.pending?.kind !== kind; i++) s = pass(s);
  expect(s.pending?.kind).toBe(kind);
  return s;
}

describe('banding: the damage screen says why you divide the other player\'s creature\'s damage', () => {
  it('an attacking band (Benalish Hero + Grizzly Bears) blocked by Hill Giant: the attacker divides the Giant\'s damage (CR 702.22k)', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Benalish Hero', 'Grizzly Bears'] }, p2: { battlefield: ['Hill Giant'] }, defs: [HERO] });
    const hero = find(s, 'Benalish Hero', 'battlefield', 'p1');
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    s = toKind(s, 'declareAttackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: hero, defender: 'p2' }, { attacker: bears, defender: 'p2' }], bands: [[hero, bears]] });
    s = toKind(s, 'declareBlockers');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Hill Giant', 'battlefield', 'p2'), attacker: hero }] });
    s = toKind(s, 'assignDamage');
    expect(s.pending?.player).toBe('p1');
    show(s);
    expect(document.querySelector('.prompt-detail')!.textContent).toContain(
      'Banding: you divide this damage, not its controller, among the creatures it is blocking, as you choose.',
    );
  });

  it('Mesa Pegasus and Grizzly Bears block Hill Giant: the defender divides the Giant\'s damage (CR 702.22j)', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Mesa Pegasus', 'Grizzly Bears'] }, defs: [PEGASUS] });
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    s = toKind(s, 'declareAttackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: giant, defender: 'p2' }] });
    s = toKind(s, 'declareBlockers');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: find(s, 'Mesa Pegasus', 'battlefield', 'p2'), attacker: giant }, { blocker: find(s, 'Grizzly Bears', 'battlefield', 'p2'), attacker: giant }] });
    s = toKind(s, 'assignDamage');
    expect(s.pending?.player).toBe('p2');
    show(s);
    expect(document.querySelector('.prompt-detail')!.textContent).toContain('among the creatures it is blocked by, as you choose.');
  });

  it('your own creature\'s damage says nothing about banding', () => {
    let s = scenario(['Grizzly Bears', 'Hill Giant'], { p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    s = toKind(s, 'declareAttackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: giant, defender: 'p2' }] });
    s = toKind(s, 'declareBlockers');
    const bears = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    s = answer(s, { kind: 'declareBlockers', blocks: bears.map((b) => ({ blocker: b, attacker: giant })) });
    s = toKind(s, 'assignDamage');
    show(s);
    expect(document.querySelector('.prompt-detail')!.textContent).not.toMatch(/Banding/);
  });
});
