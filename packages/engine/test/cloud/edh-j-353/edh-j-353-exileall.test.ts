/**
 * Round edh-j-353: "Exile all cards from all opponents' hands and graveyards." (Ashiok, Nightmare Weaver's last loyalty ability), played through the engine with a synthetic spell.
 *
 *   CR 400.1, 406.1, 701.13a, 102.3   every card in an opponent's hand or graveyard is exiled; yours, and the other zones of the opponents (library, battlefield), are not
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState } from '../../../src/index';
import { act, answer, find } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as never);
}
const SPELL = card('Test Purge', 'Sorcery', "Exile all cards from all opponents' hands and graveyards.");
const THING = card('Test Thing', 'Instant', '');
const defs = [SPELL, THING];

describe("Exile all cards from all opponents' hands and graveyards", () => {
  it('is automated', () => expect(SPELL.automation.level).toBe('full'));
  it('exiles every card in each opponent\'s hand and graveyard; leaves your own cards and the opponents\' libraries', () => {
    const s0 = mpScenario({ defs, zones: {
      p1: { hand: ['Test Purge', 'Test Thing'], graveyard: ['Test Thing'] },
      p2: { hand: ['Test Thing', 'Test Thing'], graveyard: ['Test Thing'] },
      p3: { graveyard: ['Test Thing', 'Test Thing'] },
      p4: { hand: ['Test Thing'] },
    } });
    const libs = ['p2', 'p3', 'p4'].map((p) => s0.zones.library[p]!.length);
    let s: GameState = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Purge', 'hand', 'p1') });
    for (let g = 0; g < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); g++) {
      s = s.pending.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : act(s, { type: 'pass', player: s.pending.player });
    }
    for (const p of ['p2', 'p3', 'p4']) {
      expect(s.zones.hand[p]!.filter((id) => s.objects[id]!.defId !== 'Plains')).toEqual([]);
      expect(s.zones.graveyard[p] ?? []).toEqual([]);
    }
    expect(s.zones.exile.filter((id) => s.objects[id]!.defId === 'Test Thing')).toHaveLength(6);
    expect(['p2', 'p3', 'p4'].map((p) => s.zones.library[p]!.length)).toEqual(libs);
    expect(s.zones.hand['p1']!.some((id) => s.objects[id]!.defId === 'Test Thing')).toBe(true);
    expect((s.zones.graveyard['p1'] ?? []).some((id) => s.objects[id]!.defId === 'Test Thing')).toBe(true);
  });
});
