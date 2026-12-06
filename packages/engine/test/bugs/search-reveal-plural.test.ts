import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type OracleCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

// CR 701.23a, 701.20a: a search that reveals two cards (Cultivate's wording) says "revealing them" in the other player's log
const twoLands = compileCard({ name: 'Test Twin Search', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [],
  oracle_text: 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.' } as OracleCard);

describe('the log of a search that reveals several cards', () => {
  it('"revealing them" for two cards', () => {
    let s = scenario(['Forest', 'Mountain'], { defs: [twoLands], p1: { hand: ['Test Twin Search'], library: ['Forest', 'Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Twin Search', 'hand') });
    for (let i = 0; i < 8 && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Forest', 'library'), find(s, 'Mountain', 'library')] });
    if (s.pending?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Forest', 'library')] }); // which one goes onto the battlefield
    const line = viewFor(s, 'p2').log.map((l) => l.text).find((t) => /searches their library/.test(t));
    expect(line).toMatch(/finds .*Forest.*Mountain.*, revealing them\.$|finds .*Mountain.*Forest.*, revealing them\.$/);
  });
});
