/**
 * CR 701.23a: to search a zone, a player looks at every card in it (even a hidden zone) and finds a card that matches, if any. A library search that can
 * find nothing still lets the searcher look at the whole library: they are asked once with nothing to choose and every card looked at.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type ChooseObjectsDecision, type OracleCard } from '../../src/index';
import { act, answer, find, resolveStack } from '../m12/rules/helpers';
import { scenario } from '../m3/scenario';

describe('CR 701.23a: a search looks at the whole library', () => {
  it("Bribery at a library with no creature card: Alice is shown all of Bob's library, then nothing is found", () => {
    let s = scenario(['Bribery', 'Island'], { p1: { hand: ['Bribery'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Island'] } });
    const size = s.zones.library['p2']!.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Bribery', 'hand', 'p1') });
    while (s.pending && s.pending.kind !== 'priority') {
      if (s.pending.kind === 'chooseTargets') { s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' } as never] }); continue; }
      if (s.pending.kind === 'payCost') { s = answer(s, { kind: 'payCost', auto: true }); continue; }
      break;
    }
    s = resolveStack(s);
    const d = s.pending as ChooseObjectsDecision;
    expect(d).toMatchObject({ kind: 'chooseObjects', player: 'p1', options: [], min: 0, max: 0 });
    expect(d.looked).toHaveLength(size);
    expect(d.looked!.every((id) => s.objects[id]!.zone === 'library' && s.objects[id]!.owner === 'p2')).toBe(true);
    s = answer(s, { kind: 'chooseObjects', ids: [] });
    expect(s.log.some((l) => /searches Bob's library and finds nothing/.test(l.text))).toBe(true);
  });

  it('a search of the library and the graveyard that finds nothing still shows the whole library', () => {
    const DIG = compileCard({ name: 'Test Dig', layout: 'normal', type_line: 'Sorcery', mana_cost: '{0}', colors: [],
      oracle_text: 'Search your library and graveyard for a creature card, reveal it, put it into your hand, then shuffle.' } as unknown as OracleCard);
    let s = scenario([], { p1: { hand: ['Test Dig'] }, defs: [DIG] });
    const size = s.zones.library['p1']!.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Dig', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveStack(s);
    const d = s.pending as ChooseObjectsDecision;
    expect(d).toMatchObject({ kind: 'chooseObjects', player: 'p1', options: [], min: 0, max: 0 });
    expect(d.looked).toHaveLength(size);
    s = answer(s, { kind: 'chooseObjects', ids: [] });
    expect(s.pending?.kind).toBe('priority');
  });
});
