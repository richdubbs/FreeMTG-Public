/**
 * One search is one event: the replacement effects that modify it (Aven Mindcensor: "searches the top four cards of that library instead") are applied once
 * (CR 701.23a, 614.1a, 616.1): no order prompt for two Mindcensors of one player (the same effect), one log line for one.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type DecisionAnswer, type GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

const tutor = compileCard({ oracle_id: '2bd3f3b5-1d4f-4c6e-a9b4-0d2a04b7c7a1', name: 'Demonic Tutor', layout: 'normal', mana_cost: '{1}{B}', cmc: 2, type_line: 'Sorcery',
  oracle_text: 'Search your library for a card, put that card into your hand, then shuffle.', colors: ['B'], color_identity: ['B'], keywords: [] } as never) as CardDef;

function run(mindcensors: number): { s: GameState; orderPrompts: number } {
  let s = scenario(['Aven Mindcensor', 'Lightning Bolt', 'Swamp', 'Forest'], {
    defs: [tutor],
    p1: { hand: ['Demonic Tutor'], battlefield: ['Swamp', 'Swamp'], library: ['Lightning Bolt', ...Array(10).fill('Forest')] },
    p2: { battlefield: Array(mindcensors).fill('Aven Mindcensor') },
  });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Demonic Tutor', 'hand') });
  let orderPrompts = 0;
  for (let i = 0; i < 40; i++) {
    const d = s.pending;
    if (!d) break;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
    else if (d.kind === 'chooseReplacement') { orderPrompts++; s = answer(s, { kind: 'chooseReplacement', id: (d as { options: { id: string }[] }).options[0]!.id } as DecisionAnswer); }
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(d.min, 1)) });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return { s, orderPrompts };
}

describe('a search of the searcher\'s own library is proposed once', () => {
  it('one Aven Mindcensor: one "searches only the top 4" line', () => {
    const { s } = run(1);
    expect(s.log.filter((l) => /searches only the top 4/.test(l.text))).toHaveLength(1);
  });
  it('two Aven Mindcensors: identical effects of one controller are one choice (effects/propose.ts), so the searcher is asked nothing', () => {
    const { s, orderPrompts } = run(2);
    expect(orderPrompts).toBe(0);
    expect(s.zones.hand.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toHaveLength(1);
  });
});
