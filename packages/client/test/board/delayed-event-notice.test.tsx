/**
 * Delayed triggered abilities that wait for an event and name no object are named above the prompt (board/DelayedEventNotice.tsx, CR 603.7), for their
 * controller and for the other players (the record is public). Driven with the real engine: Galvanic Iteration and Teach by Example ("When you next cast an
 * instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy."), Chandra, the Firebrand's -2 (the same rider from a loyalty
 * ability), and a Sneak Attack-like "sacrifice the creature at the beginning of the next end step", which names its object and is shown on it instead.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { DelayedEventNotice, delayedEventLines } from '../../src/board/DelayedEventNotice';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as OracleCard);
}
const COPY = 'When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.';
/** The renderer's reading of that ability. */
const READ = 'When you next cast an instant or sorcery spell this turn, copy it. You may choose new targets for the copy.';
const DEFS = [
  card('Galvanic Iteration', 'Instant', COPY),
  card('Teach by Example', 'Instant', COPY),
  card('Chandra, the Firebrand', 'Legendary Planeswalker — Chandra', `+1: Chandra deals 1 damage to any target.\n−2: ${COPY}\n−6: Chandra deals 6 damage to each of up to six targets.`, { loyalty: '3' } as Partial<OracleCard>),
  card('Test Sneak', 'Enchantment', '{0}: You may put a creature card from your hand onto the battlefield. That creature gains haste. Sacrifice the creature at the beginning of the next end step.'),
  card('Test Bear', 'Creature — Bear', '', { power: '2', toughness: '2' }),
];
const NOTICE = 'Delayed abilities waiting for an event';
const OWN = `Galvanic Iteration (your delayed ability): ${READ}`;

let picks: string[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [picks.shift()!] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function play(s: GameState, label: string, pick?: string): GameState {
  picks = pick === undefined ? [] : [pick];
  const a = legal(s, 'p1').find((x) => x.label.includes(label));
  if (!a) throw new Error(`no action ${label}: ${legal(s, 'p1').map((x) => x.label).join(' | ')}`);
  s = settle(act(s, a.action));
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
function start(): GameState {
  let s = scenario([], { p1: { battlefield: [{ name: 'Chandra, the Firebrand', counters: { loyalty: 3 } }, 'Test Sneak'], hand: ['Galvanic Iteration', 'Teach by Example', 'Test Bear'] }, p2: {}, defs: DEFS });
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const lines = (s: GameState, p: 'p1' | 'p2') => delayedEventLines(viewFor(s, p)).map((l) => l.text);

describe('delayed abilities that wait for an event and name no object', () => {
  it('CR 603.7: "when you next cast an instant or sorcery spell this turn" is named for its controller and quoted for the opponent', () => {
    const s = play(start(), 'Cast Galvanic Iteration');
    expect(s.delayedTriggers).toHaveLength(1);
    expect(lines(s, 'p1')).toEqual([OWN]);
    expect(lines(s, 'p2')).toEqual([`Galvanic Iteration (${s.players[0]!.name}'s delayed ability): “${READ}”`]);
    render(<GameBoard view={viewFor(s, 'p1')} prompt={<DelayedEventNotice />} />);
    expect(screen.getByRole('status', { name: NOTICE }).textContent).toBe(OWN);
  });
  it('gone once it triggers: the next instant is copied and nothing waits any more', () => {
    let s = play(start(), 'Cast Galvanic Iteration');
    s = play(s, 'Cast Teach by Example');
    // Galvanic Iteration copied Teach by Example: the copy and the original each made their own rider, and Galvanic Iteration's is used up
    expect(lines(s, 'p1')).toEqual([`Teach by Example (your delayed ability): ${READ}`, `Teach by Example (your delayed ability): ${READ}`]);
    render(<GameBoard view={viewFor(s, 'p1')} prompt={<DelayedEventNotice />} />);
    expect(screen.getByRole('status', { name: NOTICE }).textContent).not.toContain('Galvanic Iteration');
  });
  it('a loyalty ability\'s rider (Chandra, the Firebrand -2) is named too, and ends with the turn', () => {
    let s = play(start(), 'Firebrand: -2');
    expect(lines(s, 'p1')).toEqual([`Chandra, the Firebrand (your delayed ability): ${READ}`]);
    for (let i = 0; i < 40 && s.turn.number === 1; i++) s = pass(s);
    expect(lines(s, 'p1')).toEqual([]);
    render(<GameBoard view={viewFor(s, 'p1')} prompt={<DelayedEventNotice />} />);
    expect(screen.queryByRole('status', { name: NOTICE })).toBeNull();
  });
  it('a delayed ability that names an object is not listed (it is shown on that object)', () => {
    let s = start();
    s = play(s, 'Test Sneak', find(s, 'Test Bear', 'hand', 'p1'));
    expect(s.delayedTriggers).toHaveLength(1);
    expect(lines(s, 'p1')).toEqual([]);
  });
});
