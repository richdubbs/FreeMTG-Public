/**
 * Cards that go from one pile to another (a mill, CR 701.17a; a graveyard exiled, CR 406; a graveyard shuffled into a library, CR 701.24a) have no card on
 * the table before or after the move. The board flies each of them between the two piles (fx/plan.ts#pileFlights), so the player sees what moved where,
 * not only a count that changed.
 */
import type { CardDef, DecisionAnswer, GameEvent, GameState, OracleCard } from '@openmtg/engine';
import { applyAction, compileCard, viewFor } from '@openmtg/engine';
import { eventsForViewer } from '@openmtg/play/redactEvents';
import { describe, expect, it } from 'vitest';
import { classifyMove, pileFlights, planBatch } from '../../src/board/fx/plan';
import { answer, find, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const ROCK = card('Test Rock', 'Artifact', '');
const MILL = card('Test Mill', 'Sorcery', 'Target player mills three cards.');
const CRYPT = card('Test Crypt', 'Sorcery', "Exile target player's graveyard.");

/** Alice casts `spell` at Bob; returns the events of the resolution and the views of `viewer` before and after it. */
function resolveAtBob(spell: string, viewer: 'p1' | 'p2') {
  let s: GameState = scenario([], { p1: { hand: [spell] }, p2: { graveyard: ['Test Rock', 'Test Rock'], library: ['Test Rock', 'Test Rock', 'Test Rock'] }, defs: [ROCK, MILL, CRYPT] });
  s = applyAction(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') } as never).state;
  s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
  if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  const before = s;
  const events: GameEvent[] = [];
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) {
    const r = applyAction(s, { type: 'pass', player: s.pending!.player } as never);
    events.push(...r.events);
    s = r.state;
  }
  return { events: eventsForViewer(s, events, viewer), from: viewFor(before, viewer), to: viewFor(s, viewer) };
}

describe('cards moving between piles fly from one pile to the other', () => {
  it('CR 701.17a: the three milled cards fly from the library to the graveyard, for both players', () => {
    for (const viewer of ['p1', 'p2'] as const) {
      const { events, from, to } = resolveAtBob('Test Mill', viewer);
      const flights = pileFlights(planBatch(events, from, to).b.moves);
      expect(flights.map((m) => `${m.owner}:${m.from}>${m.to}`)).toEqual(Array(3).fill('p2:library>graveyard'));
    }
  });

  it('CR 406.1: the exiled graveyard flies from the graveyard to the exile pile', () => {
    const { events, from, to } = resolveAtBob('Test Crypt', 'p1');
    expect(pileFlights(planBatch(events, from, to).b.moves).map((m) => `${m.owner}:${m.from}>${m.to}`)).toEqual(Array(2).fill('p2:graveyard>exile'));
  });

  it('only pile-to-pile moves, at most six per pair of piles; a token or a move already shown is not flown again', () => {
    const v = viewFor(scenario([], {}), 'p1');
    const z = (over: Partial<Extract<GameEvent, { type: 'zoneChanged' }>>) => classifyMove({ type: 'zoneChanged', oldId: 'x', newId: 'y', from: 'library', to: 'graveyard', owner: 'p1', controller: 'p1', name: '', ...over }, v);
    const mill = Array.from({ length: 9 }, () => z({}));
    const others = [z({ from: 'battlefield' }), z({ from: 'hand' }), z({ to: 'hand' }), z({ from: 'graveyard', to: 'graveyard' }), { ...z({}), token: true }, { ...z({}), shownInA: true }];
    expect(pileFlights([...mill, ...others])).toHaveLength(6);
    expect(pileFlights([z({ from: 'graveyard', to: 'library' }), z({ from: 'library', to: 'exile' })])).toHaveLength(2);
  });
});
