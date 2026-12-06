/**
 * Delayed triggered abilities whose event names an object ("When that creature dies this turn, ...", earthbend's "When it dies or is exiled, return it to the
 * battlefield tapped", CR 603.7c) are shown on that object in the event's printed words (board/lasting.ts), for every player, and are not listed in the
 * notice of abilities that name no object (board/DelayedEventNotice.tsx). Once the object has left (CR 400.7), the ability can no longer trigger and is shown
 * nowhere. Driven with the real engine from the real Oracle text.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { DelayedEventNotice, delayedEventLines } from '../../src/board/DelayedEventNotice';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as OracleCard);
}
const DEFS = [
  card('A Good Day to Die', 'Instant', 'Target creature gets +2/+0 until end of turn. When that creature dies this turn, you draw a card.'),
  card('Burn Away', 'Instant', "Burn Away deals 6 damage to target creature. When that creature dies this turn, exile its controller's graveyard."),
  card('Earthbending Lesson', 'Sorcery — Lesson', "Earthbend 4. (Target land you control becomes a 0/0 creature with haste that's still a land. Put four +1/+1 counters on it. When it dies or is exiled, return it to the battlefield tapped.)"),
  card('Test Bear', 'Creature — Bear', '', { power: '2', toughness: '2' }),
  card('Big Ox', 'Creature — Ox', '', { power: '1', toughness: '9' }),
];

function cast(name: string, target: (s: GameState) => string): GameState {
  let s = scenario(['Forest'], { p1: { battlefield: ['Test Bear', 'Forest'], hand: [name] }, p2: { battlefield: ['Big Ox'] }, defs: DEFS } as Parameters<typeof scenario>[1]);
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  s = act(s, legal(s, 'p1').find((x) => x.label.includes(name))!.action);
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target(s) }] } as DecisionAnswer);
  }
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}
const marks = (s: GameState, p: 'p1' | 'p2', id: string) => {
  const v = viewFor(s, p);
  return lastingMarkers(v, v.objects[id]!).map((m) => m.text);
};
const notice = (s: GameState, p: 'p1' | 'p2') => delayedEventLines(viewFor(s, p)).map((l) => l.text);

describe('delayed abilities whose event names an object', () => {
  it('A Good Day to Die: "when it dies this turn" is on the creature, for both players, and not a vague notice line', () => {
    const s = cast('A Good Day to Die', (x) => find(x, 'Test Bear', 'battlefield', 'p1'));
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    expect(s.delayedTriggers).toHaveLength(1);
    expect(marks(s, 'p1', bear)).toContain('When it dies this turn: draw a card (A Good Day to Die)');
    expect(marks(s, 'p2', bear)).toContain(`When it dies this turn: “draw a card” (A Good Day to Die, ${s.players[0]!.name}'s)`);
    expect(notice(s, 'p1')).toEqual([]);
    expect(notice(s, 'p2')).toEqual([]);
    render(<GameBoard view={viewFor(s, 'p1')} prompt={<DelayedEventNotice />} />);
    expect(screen.queryByRole('status', { name: 'Delayed abilities waiting for an event' })).toBeNull();
  });
  it('Burn Away on a creature that survives: the opponent sees what happens to their graveyard if it dies', () => {
    const s = cast('Burn Away', (x) => find(x, 'Big Ox', 'battlefield', 'p2'));
    const ox = find(s, 'Big Ox', 'battlefield', 'p2');
    expect(marks(s, 'p2', ox)).toContain(`When it dies this turn: “exile all cards from its controller's graveyard” (Burn Away, ${s.players[0]!.name}'s)`);
  });
  it('Burn Away kills its creature: the used ability is no longer shown (before: "waits for its event" stayed until end of turn)', () => {
    const s = cast('Burn Away', (x) => find(x, 'Test Bear', 'battlefield', 'p1'));
    expect(s.delayedTriggers).toHaveLength(1);
    expect(notice(s, 'p1')).toEqual([]);
    const v = viewFor(s, 'p1');
    for (const o of Object.values(v.objects)) expect(lastingMarkers(v, o).map((m) => m.text).join(' ')).not.toContain('Burn Away');
  });
  it('earthbend: one marker in the printed words, "returns to the battlefield tapped when it dies or is exiled"', () => {
    const s = cast('Earthbending Lesson', (x) => find(x, 'Forest', 'battlefield', 'p1'));
    const land = find(s, 'Forest', 'battlefield', 'p1');
    expect(s.delayedTriggers).toHaveLength(2);
    expect(marks(s, 'p1', land)).toEqual(['Returns to the battlefield tapped when it dies or is exiled (Earthbending Lesson)']);
    expect(marks(s, 'p2', land)).toEqual([`Returns to the battlefield tapped when it dies or is exiled (Earthbending Lesson, ${s.players[0]!.name}'s)`]);
    expect(notice(s, 'p1')).toEqual([]);
  });
});
