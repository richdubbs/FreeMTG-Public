/**
 * CR 733.2a, 733.2c, 701.22a: a shortcut of a sacrifice loop whose outlet scries (Viscera Seer, Kitchen Finks, Solemnity). The recorded scry answer named
 * the card that was on top in the pass played by hand; in each repeated pass the scry looks at another card. The answer is replayed by its place among the
 * cards looked at (the top card), not by the card, which is no longer among them.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { defs } from './oracle';

function pass(s: GameState): GameState {
  return act(s, { type: 'pass', player: s.pending!.player });
}

describe('CR 733.2c: "Repeat" of a Viscera Seer loop that scries', () => {
  it('the scry answer "put the top card on the bottom" is replayed in each pass', () => {
    let s = scenario(['Island'], {
      defs: defs('Viscera Seer', 'Kitchen Finks', 'Solemnity'),
      stops: { fullControl: false },
      p1: { battlefield: ['Viscera Seer', 'Kitchen Finks', 'Solemnity'], library: ['Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'] },
    });
    const seer = find(s, 'Viscera Seer', 'battlefield');
    const cardsOf = (st: GameState): string[] => st.zones.library.p1!.map((id) => st.objects[id]!.cardId!);
    const top4 = cardsOf(s).slice(0, 4);
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === seer)!.action);
    // the cost: sacrifice Kitchen Finks
    while (s.pending?.kind !== 'priority') {
      if (s.pending?.kind === 'chooseObjects' && s.pending.player === 'p1' && s.pending.options.includes(find(s, 'Kitchen Finks', 'battlefield'))) {
        s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Kitchen Finks', 'battlefield')] });
      } else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${s.pending?.kind}: ${JSON.stringify(s.pending)}`);
    }
    const startLife = s.players[0]!.life;
    // resolve the stack by hand; the scry puts the top card on the bottom
    let scried = 0;
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseObjects' && /^Scry/.test(d.prompt)) { s = answer(s, { kind: 'chooseObjects', ids: [d.options[0]!] }); scried++; }
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
      else throw new Error(`unexpected ${d.kind}`);
    }
    expect(scried).toBe(1);
    expect(s.players[0]!.life).toBe(startLife + 2);
    const before = s.log.length;
    // repeat every step since the activation (the activation and the passes), 3 times
    const steps = (s.turnActions ?? []).filter((r) => r.action.player === 'p1').length;
    s = act(s, { type: 'shortcut', player: 'p1', steps, times: 3 });
    s = answer(s, { kind: 'shortcut' });
    const log = s.log.slice(before).map((l) => l.text);
    expect(log.filter((l) => l.includes('no longer goes the same way'))).toEqual([]);
    expect(log.some((l) => l.startsWith('Passes 2 to 3 went the same way'))).toBe(true);
    expect(s.players[0]!.life).toBe(startLife + 2 * 4);
    expect(log.filter((l) => l.startsWith('The ability of Viscera Seer resolves: Alice scries 1, putting 0 cards on top and a card on the bottom'))).toHaveLength(1); // pass 1; passes 2-3 are summed up
    // each scry put the card then on top on the bottom: the first four cards are now the last four, in the order they went there
    expect(cardsOf(s).slice(-4)).toEqual(top4);
  });

  /** Activate the outlet sacrificing Kitchen Finks, resolve everything by hand (`pick` answers the library question), then propose "repeat" `times` times. */
  function loop(outletText: string, pick: (d: { prompt: string; options: string[] }) => string[], times: number): { s: GameState; cards: string[]; log: string[] } {
    const outlet = compileCard({ name: 'Test Outlet', layout: 'normal', mana_cost: '{B}', type_line: 'Creature — Vampire', oracle_text: outletText, power: '1', toughness: '1', colors: ['B'], keywords: [] } as unknown as OracleCard);
    let s = scenario(['Island', 'Forest', 'Mountain', 'Swamp'], {
      stops: { fullControl: false },
      defs: [...defs('Kitchen Finks', 'Solemnity'), outlet],
      p1: { battlefield: ['Test Outlet', 'Kitchen Finks', 'Solemnity'], library: ['Forest', 'Mountain', 'Island', 'Swamp', 'Forest', 'Mountain', 'Swamp', 'Forest', 'Mountain', 'Swamp'] },
    });
    const cards = s.zones.library.p1!.map((id) => s.objects[id]!.cardId!);
    const seer = find(s, 'Test Outlet', 'battlefield');
    s = act(s, legalActions(s, 'p1').find((a) => a.kind === 'activate' && a.object === seer)!.action);
    while (s.pending?.kind !== 'priority') {
      if (s.pending?.kind === 'chooseObjects' && s.pending.options.includes(find(s, 'Kitchen Finks', 'battlefield'))) s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Kitchen Finks', 'battlefield')] });
      else if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${s.pending?.kind}`);
    }
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = pass(s);
      else if (d.kind === 'chooseObjects' && d.options.includes(find(s, 'Kitchen Finks', 'battlefield'))) s = answer(s, { kind: 'chooseObjects', ids: [] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: pick(d) });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const before = s.log.length;
    const steps = (s.turnActions ?? []).filter((r) => r.action.player === 'p1').length;
    s = act(s, { type: 'shortcut', player: 'p1', steps, times });
    s = answer(s, { kind: 'shortcut' });
    return { s, cards, log: s.log.slice(before).map((l) => l.text) };
  }

  it('"Draw a card, then scry 2": the first card looked at is the one put on the bottom in every pass (its place counted as the step begins)', () => {
    const { s, cards, log } = loop('Sacrifice a creature: Draw a card, then scry 2.', (d) => [d.options[0]!], 2);
    expect(log.filter((l) => l.includes('no longer goes the same way'))).toEqual([]);
    // by hand: draws card 0, puts card 1 on the bottom; then card 2 drawn, card 3 to the bottom; card 4 drawn, card 5 to the bottom
    expect(s.zones.library.p1!.slice(-3).map((id) => s.objects[id]!.cardId)).toEqual([cards[1], cards[3], cards[5]]);
    expect(s.zones.hand.p1!.map((id) => s.objects[id]!.cardId)).toEqual([cards[0], cards[2], cards[4]]);
  });

  it('negative: a library search is never replayed by place: the shortcut stops instead of taking another card', () => {
    const { s, log } = loop('Sacrifice a creature: Search your library for a card, put that card into your hand, then shuffle.', (d) => [d.options[0]!], 2);
    expect(log.some((l) => l.startsWith('The shortcut stops before pass 1') && l.includes('no longer goes the same way'))).toBe(true);
    expect(s.zones.hand.p1).toHaveLength(1);
  });
});

