/**
 * Search for Azcanta's "you may transform" question names the card once: the question already says "transform Search for Azcanta", so no
 * "(it: Search for Azcanta)" is added after it (CR 608.2d, 701.28a). A question whose words do not name the card still gets it (Delver of Secrets,
 * prompts-wording-2.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '../../src/index';
import { answer, pass, scenario } from '../m3/scenario';

const AZCANTA = compileCard({
  name: 'Search for Azcanta // Azcanta, the Sunken Ruin', layout: 'transform', type_line: 'Legendary Enchantment // Legendary Land', keywords: ['Surveil', 'Transform'],
  card_faces: [
    { name: 'Search for Azcanta', mana_cost: '{1}{U}', type_line: 'Legendary Enchantment', colors: ['U'],
      oracle_text: 'At the beginning of your upkeep, surveil 1. Then if you have seven or more cards in your graveyard, you may transform Search for Azcanta. (Look at the top card of your library. You may put that card into your graveyard.)' },
    { name: 'Azcanta, the Sunken Ruin', mana_cost: '', type_line: 'Legendary Land', colors: [],
      oracle_text: '(Transforms from Search for Azcanta.)\n{T}: Add {U}.\n{2}{U}, {T}: Look at the top four cards of your library. You may reveal a noncreature, nonland card from among them and put it into your hand. Put the rest on the bottom of your library in any order.' },
  ],
} as unknown as OracleCard);

describe('Search for Azcanta: the transform question', () => {
  it('asks "you may transform Search for Azcanta" without repeating the name in "(it: ...)", and transforms on yes', () => {
    let s: GameState = scenario(['Island'], {
      defs: [AZCANTA],
      p1: { battlefield: [AZCANTA.name, 'Island'], graveyard: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'], library: ['Island', 'Island', 'Island'] },
      p2: {},
    } as any);
    // to Alice's next upkeep: the trigger, the surveil pick (keep the card on top), then the question
    for (let i = 0; i < 80 && s.pending?.kind !== 'yesNo'; i++) {
      const d: any = s.pending;
      if (d?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [] });
      else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else s = pass(s);
    }
    const q: any = viewFor(s, 'p1').pending;
    expect(q?.kind).toBe('yesNo');
    expect(q.prompt).toMatch(/you may transform Search for Azcanta\./);
    expect(q.prompt).not.toMatch(/\(it: /);
    s = answer(s, { kind: 'yesNo', yes: true });
    for (let i = 0; i < 6 && s.zones.stack.length; i++) s = pass(s);
    expect(s.log.some((l) => /Search for Azcanta transforms into Azcanta, the Sunken Ruin/.test(l.text))).toBe(true);
  });
});
