/**
 * Mox Diamond (CR 614.1a, 614.6): "If Mox Diamond would enter, you may discard a land card instead. If you do, put Mox Diamond onto the battlefield. If
 * you don't, put it into its owner's graveyard." The log's first line says the card would enter the battlefield, and does not promise that it will.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
}
const MOX = card('Mox Diamond', 'Artifact', "If Mox Diamond would enter, you may discard a land card instead. If you do, put Mox Diamond onto the battlefield. If you don't, put it into its owner's graveyard.\n{T}: Add one mana of any color.");

const onStack = (s: GameState): boolean => Object.values(s.objects).some((o) => o.zone === 'stack' && o.kind === 'card' && s.defs[o.defId]?.name === 'Mox Diamond');

function castMox(discard: boolean): GameState {
  let s = scenario(['Island'], { p1: { hand: ['Mox Diamond', 'Island'], library: ['Island', 'Island', 'Island'] }, defs: [MOX] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mox Diamond', 'hand', 'p1') });
  for (let i = 0; i < 40 && s.pending && onStack(s); i++) {
    const d = s.pending as unknown as { kind: string; player: string; options?: string[] };
    if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player as 'p1' });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: discard });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: discard ? [d.options![0]!] : [] } as never);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
const lines = (s: GameState): string[] => s.log.map((l) => l.text);

describe('Mox Diamond: the log of its replacement effect', () => {
  it('no land discarded: it goes to the graveyard, and no line says it enters the battlefield', () => {
    const s = castMox(false);
    expect(Object.values(s.objects).some((o) => o.zone === 'graveyard' && s.defs[o.defId]?.name === 'Mox Diamond')).toBe(true);
    const text = lines(s).join('\n');
    expect(text).toContain('Mox Diamond: Mox Diamond would enter the battlefield; something else happens first, and whether it does depends on that.');
    expect(text).not.toMatch(/put into a battlefield|then it does\./);
  });
  it('a land discarded: it enters the battlefield', () => {
    const s = castMox(true);
    expect(Object.values(s.objects).some((o) => o.zone === 'battlefield' && s.defs[o.defId]?.name === 'Mox Diamond')).toBe(true);
    expect(lines(s).join('\n')).toContain('Mox Diamond would enter the battlefield; something else happens first, and whether it does depends on that.');
  });
});
