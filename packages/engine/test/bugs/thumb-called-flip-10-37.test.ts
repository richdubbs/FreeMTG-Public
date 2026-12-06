/**
 * Krark's Thumb on a called flip (CR 705.1, 705.2, 614.1a): the question that asks which of the two coins to keep says what the player called and which
 * result wins, so the player keeps the right coin without looking back at the call.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { answer, pass, scenario } from '../m3/scenario';
import { castCard } from '../m5/announce/support';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
}
const THUMB = card('Test Thumb', 'Legendary Artifact', 'If you would flip a coin, instead flip two coins and ignore one.');
const COIN = card('Coin Omen', 'Sorcery', 'Flip a coin. If you win the flip, you gain 3 life.');
const CLASH = card('Clash Omen', 'Sorcery', 'Flip a coin. If it comes up tails, you lose 1 life.');
type Opt = { id: string; label: string };
type Pending = { kind: string; prompt: string; options: Opt[] };

/** Casts `name` with Test Thumb out, calls tails, and returns the first "which result do you keep?" question seen over several seeds. */
function keepQuestion(d: CardDef): Pending {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']) {
    let s: GameState = scenario([], { defs: [d, THUMB], p1: { hand: [d.name], battlefield: ['Test Thumb'] }, seed });
    s = castCard(s, d.name);
    for (let g = 0; g < 30; g++) {
      const p = s.pending as unknown as Pending | undefined;
      if (!p) break;
      if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
      else if (p.kind === 'chooseOption' && /^Call the coin flip/.test(p.prompt)) s = answer(s, { kind: 'chooseOption', ids: ['tails'] } as never);
      else if (p.kind === 'chooseOption' && /which result do you keep/.test(p.prompt)) return p;
      else break;
    }
  }
  throw new Error('no seed flipped two different coins');
}

describe('10-37: Krark\'s Thumb keeps the coin the player chooses, told what they called', () => {
  it('a called flip: the question names the call and which coin wins', () => {
    const p = keepQuestion(COIN);
    expect(p.prompt).toMatch(/^You called tails\. Flip 2 coins \((heads, tails|tails, heads)\) and ignore all but one: which result do you keep\?$/);
    expect(p.options).toEqual(expect.arrayContaining([{ id: 'tails', label: 'Tails (wins the flip)' }, { id: 'heads', label: 'Heads (loses the flip)' }]));
  });
  it('an uncalled flip (nobody wins or loses it): no call is named', () => {
    const p = keepQuestion(CLASH);
    expect(p.prompt).toMatch(/^Flip 2 coins/);
    expect(p.options.map((o) => o.label).sort()).toEqual(['Heads', 'Tails']);
  });
});
