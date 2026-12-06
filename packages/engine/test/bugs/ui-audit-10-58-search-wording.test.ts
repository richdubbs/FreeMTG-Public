/**
 * Searching for cards another player then splits (CR 701.23a, 608.2d): the searcher's question says what is looked for in the card's words and names the
 * card. Intuition's "Search your library for three cards and reveal them" reads "for three cards" (not "for three cards and"); Gifts Ungiven's one-at-a-time
 * search ("up to four cards with different names") names Gifts Ungiven.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function searchPrompt(spell: string): string {
  let s: GameState = scenario([spell, 'Island', 'Serra Angel', 'Deep Analysis'], { p1: { hand: [spell], battlefield: ['Island', 'Island', 'Island', 'Island'], library: ['Island', 'Serra Angel', 'Deep Analysis', 'Island'] } });
  s = castAuto(s, spell, { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer] });
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('chooseObjects');
  return (s.pending as unknown as { prompt: string }).prompt;
}

describe('searching for cards an opponent then splits: the question reads right', () => {
  it('Intuition: "for three cards", not "for three cards and"', () => {
    expect(searchPrompt('Intuition')).toBe('Search your library for three cards (3, for Intuition).');
  });
  it('Gifts Ungiven: the one-at-a-time search names the card', () => {
    expect(searchPrompt('Gifts Ungiven')).toBe('Search your library for a card with a name different from the others (1 of up to 4, for Gifts Ungiven).');
  });
});

/** p1 casts `spell` (revealing the top five cards of p1's library); p1 or p2 separates as the card says; returns the "choose a pile" question. */
const PILES: Record<string, string> = {
  'Steam Augury': 'Reveal the top five cards of your library and separate them into two piles. An opponent chooses one of those piles. Put that pile into your hand and the other into your graveyard.',
  'Fact or Fiction': 'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.',
};
const pileCard = (name: string): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Instant', oracle_text: PILES[name], colors: [], keywords: [] } as unknown as OracleCard);
function pileQuestion(spell: string): { player: string; prompt: string } {
  let s: GameState = scenario(['Island', 'Mountain', 'Serra Angel'], { defs: [pileCard(spell)], p1: { hand: [spell], battlefield: ['Island', 'Island', 'Mountain', 'Mountain'], library: ['Island', 'Serra Angel', 'Mountain', 'Island', 'Island', 'Mountain'] } });
  s = castAuto(s, spell);
  for (let i = 0; i < 12 && s.pending; i++) {
    const d = s.pending as unknown as { kind: string; player: string; prompt: string; options: string[] };
    if (d.kind === 'chooseOption' && /choose a pile/.test(d.prompt)) return { player: d.player, prompt: d.prompt };
    if (d.kind === 'chooseObjects' && /two piles/.test(d.prompt)) { s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, 1) } as DecisionAnswer); continue; }
    s = pass(s);
  }
  throw new Error('no pile question');
}

describe('choosing a pile for another player\'s spell: the question says what the pile is for', () => {
  it("Steam Augury: the opponent's question carries the card's words (the chosen pile goes to the caster's hand)", () => {
    const q = pileQuestion('Steam Augury');
    expect(q.player).toBe('p2');
    expect(q.prompt).toMatch(/^Steam Augury: choose a pile\. \(.*An opponent chooses one of those piles\. Put that pile into your hand and the other into your graveyard\.\)$/);
  });
  it('Fact or Fiction: the caster chooses for themselves, the question stays short', () => {
    expect(pileQuestion('Fact or Fiction')).toEqual({ player: 'p1', prompt: 'Fact or Fiction: choose a pile.' });
  });
});
