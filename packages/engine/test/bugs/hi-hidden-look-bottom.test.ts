import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '../../src/index';
import { answer, castAuto, find, pass, scenario, advanceTo } from '../m3/scenario';

// "Look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random
// order": only the player who looked learns the cards (CR 400.2, 401.4); the library's owner and a spectator read "a card".
const REVEALER = compileCard({ name: 'Test Revealer', layout: 'normal', mana_cost: '{1}{G}', type_line: 'Enchantment', colors: ['G'], oracle_text: 'Play with the top card of your library revealed.' } as OracleCard);

function gonti(lens: boolean | string): GameState {
  let s: GameState = scenario(['Gonti, Lord of Luxury', 'Island', 'Forest', 'Swamp', 'Lens of Clarity'], {
    defs: [REVEALER],
    p2: { hand: ['Gonti, Lord of Luxury'], battlefield: Array(4).fill('Swamp') },
    p1: { library: ['Island', 'Forest', 'Island', 'Forest', 'Island', 'Island'], battlefield: lens === false ? [] : [lens === true ? 'Lens of Clarity' : lens] },
  });
  s = advanceTo(s, 2, 'main1');
  s = castAuto(s, 'Gonti, Lord of Luxury', { player: 'p2' });
  for (let i = 0; i < 20 && !(s.pending?.kind === 'priority' && s.zones.stack.length === 0 && i > 2); i++) {
    const d = s.pending as { kind: string; options?: string[] } | null;
    if (!d) break;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [d.options![0]!] } as never);
    else break;
  }
  expect(find(s, 'Gonti, Lord of Luxury', 'battlefield', 'p2')).toBeDefined();
  return s;
}
const lines = (s: GameState, v: 'p1' | 'p2' | null) => viewFor(s, v).log.map((l) => l.text).filter((t) => / is put |looks at|chooses/.test(t));

describe('cards looked at and put on the bottom are named only to the player who looked', () => {
  it('Gonti, Lord of Luxury', () => {
    const s = gonti(false);
    expect(lines(s, 'p2').filter((t) => /^(Island|Forest) is put on the bottom of its owner's library\.$/.test(t))).toHaveLength(3);
    for (const v of ['p1', null] as const) {
      const seen = lines(s, v);
      expect(seen.filter((t) => t === "A card is put on the bottom of Alice's library.")).toHaveLength(3);
      for (const t of seen) expect(t).not.toMatch(/Island|Forest/);
    }
  });

  it('with Lens of Clarity, its controller learns none of the cards, not even the one that was on top (CR 401.5, 701.20e)', () => {
    const s = gonti(true);
    const put = (v: 'p1' | 'p2' | null) => lines(s, v).filter((t) => / is put on the bottom of (its owner's|Alice's) library\.$/.test(t));
    expect(put('p2').filter((t) => /^(Island|Forest) is put/.test(t))).toHaveLength(3);
    expect(put('p1')).toHaveLength(3);
    expect(put('p1').filter((t) => t === "A card is put on the bottom of Alice's library.")).toHaveLength(3);
  });

  it('with the top card of the library revealed (Courser of Kruphix), no other player learns the cards (CR 401.2, 701.20e)', () => {
    expect(REVEALER.automation.level).toBe('full');
    const s = gonti('Test Revealer');
    const put = (v: 'p1' | 'p2' | null) => lines(s, v).filter((t) => / is put on the bottom of (its owner's|Alice's) library\.$/.test(t));
    expect(put(null)).toHaveLength(3);
    expect(put(null).filter((t) => t === "A card is put on the bottom of Alice's library.")).toHaveLength(3);
    expect(put('p1').filter((t) => t === "A card is put on the bottom of Alice's library.")).toHaveLength(3);
    expect(put('p2').filter((t) => /^(Island|Forest) is put/.test(t))).toHaveLength(3);
  });
});
