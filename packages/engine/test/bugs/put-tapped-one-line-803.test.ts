/**
 * "Search your library for a basic land card, put that card onto the battlefield tapped" (Rampant Growth, CR 701.23a, 614.1c) was two log lines in the
 * wrong order: "Forest enters tapped." then "Forest is put onto the battlefield.". It is one line: "Forest is put onto the battlefield tapped.". A land
 * that enters tapped by its own ability still says so on its own line.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

const RAMPANT: CardDef = compileCard({ name: 'Rampant Growth', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: [],
  oracle_text: 'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.' } as OracleCard);

const texts = (s: GameState): string[] => s.log.map((e) => e.text);

function search(library: string[], pick: string): GameState {
  let s = scenario(['Forest', 'Island', 'Lightning Bolt', 'Tapland Test'].filter((n) => library.includes(n) || n === 'Forest'), { p1: { hand: ['Rampant Growth'], library }, defs: [RAMPANT] });
  s = castAuto(s, 'Rampant Growth');
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
  const d = s.pending as unknown as { options: string[] };
  const id = d.options.find((o) => s.defs[s.objects[o]!.defId]!.name === pick)!;
  s = answer(s, { kind: 'chooseObjects', ids: [id] } as DecisionAnswer);
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('a card put onto the battlefield tapped is one log line', () => {
  it('CR 701.23a, 614.1c: Rampant Growth finds a Forest', () => {
    const s = search(['Forest', 'Lightning Bolt', 'Forest'], 'Forest');
    const t = texts(s);
    expect(t).toContain('Forest is put onto the battlefield tapped.');
    expect(t).not.toContain('Forest enters tapped.');
    expect(t).not.toContain('Forest is put onto the battlefield.');
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Forest' && s.objects[id]!.tapped)).toBe(true);
  });
});
