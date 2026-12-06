/**
 * Dig Up (CR 702.148a, 701.23): "Cleave {1}{B}{B}{G}. Search your library for a [basic land] card, [reveal it,] put it into your hand, then shuffle." The search question quotes
 * the text as read for this cast: cast for its mana cost the words stay and the brackets go; cast for its cleave cost the bracketed words are gone. The cleaved search
 * offers any card and must find one; only the uncleaved one reveals the card to the opponent.
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState } from '../../src/index';
import { viewFor } from '../../src/index';
import { answer, castAuto, legal, passBoth, scenario } from '../m3/scenario';

function search(method?: string): GameState {
  const s = scenario(['Dig Up', 'Forest', 'Swamp', 'Island', 'Grizzly Bears'], { p1: { hand: ['Dig Up'], battlefield: ['Forest', 'Swamp', 'Swamp', 'Forest'], library: ['Island', 'Grizzly Bears'] } });
  return passBoth(castAuto(s, 'Dig Up', method ? { method } : {}));
}
const pick = (s: GameState, name: string): GameState => {
  const d = s.pending as { options: ({ id: string } | string)[] };
  const id = d.options.map((o) => (typeof o === 'string' ? o : o.id)).find((o) => s.objects[o]?.defId === name)!;
  return answer(s, { kind: 'chooseObjects', ids: [id] } as DecisionAnswer);
};

describe('Dig Up: the search question reads the text of this cast', () => {
  it('cast for its mana cost: "for a basic land card", no brackets; finding nothing is allowed; the card is revealed', () => {
    const s = search();
    const d = s.pending as { kind: string; prompt: string; min: number; options: unknown[] };
    expect(d.kind).toBe('chooseObjects');
    expect(d.prompt).toBe('Search your library for a basic land card (0 to 1, for Dig Up).');
    expect(d.min).toBe(0);
    const t = pick(s, 'Island');
    expect(viewFor(t, 'p2').log.some((l) => /finds Island, revealing it/.test(l.text))).toBe(true);
  });
  it('cast for its cleave cost: "for a card", any card, one must be found; the opponent is not told which', () => {
    const s = search('cleave');
    const d = s.pending as { prompt: string; min: number; options: unknown[] };
    expect(d.prompt).toBe('Search your library for a card (1, for Dig Up).');
    expect(d.min).toBe(1);
    const t = pick(s, 'Grizzly Bears');
    expect(viewFor(t, 'p1').log.some((l) => /finds Grizzly Bears\./.test(l.text))).toBe(true);
    expect(viewFor(t, 'p2').log.some((l) => /Grizzly Bears/.test(l.text))).toBe(false);
  });
});

describe('Lantern Flare: the cleave way is offered with its X', () => {
  it('CR 107.3: "Cleave {X}{R}{W}" is labelled with {X}, not as if X were 0', () => {
    const s = scenario(['Lantern Flare', 'Mountain', 'Plains', 'Grizzly Bears'], { p1: { hand: ['Lantern Flare'], battlefield: ['Mountain', 'Plains', 'Plains', 'Grizzly Bears'] } });
    const cleave = legal(s, 'p1', 'cast').find((a) => /Lantern Flare/.test(a.label) && /cleave/i.test(a.label));
    expect(cleave).toBeDefined();
    expect((cleave as { cost?: string }).cost).toBe('{X}{R}{W}');
  });
});
