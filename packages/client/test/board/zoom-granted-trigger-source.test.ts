/**
 * Card zoom: a gained triggered ability that is not a keyword (Kira, Great Glass-Spinner: "Creatures you control have 'Whenever this creature becomes the target
 * of a spell or ability for the first time each turn, counter that spell or ability.'") names the permanent that grants it (CR 613.1f), as a gained keyword does.
 */
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { cardSymbolsOf } from '../../src/board/cardSymbols';
import { charsOf, permanentInfo, targetName } from '../../src/board/model';
import { find, scenario } from '../../../engine/test/m3/scenario';

const KIRA = compileCard({
  name: 'Kira, Great Glass-Spinner', layout: 'normal', mana_cost: '{1}{U}{U}', type_line: 'Legendary Creature — Spirit', power: '2', toughness: '2', colors: ['U'], keywords: ['Flying'],
  oracle_text: 'Flying\nCreatures you control have "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability."',
} as OracleCard);

function granted(s: GameState, id: string, viewer: string) {
  const view = viewFor(s, viewer);
  const o = view.objects[id]!;
  const items = cardSymbolsOf({ view, obj: o, chars: charsOf(view, o), info: permanentInfo(view, o), nameOf: (x) => targetName(view, x), targetMarkers: [], promptMark: [] });
  return items.filter((i) => i.tone === 'granted').map((i) => i.meaning);
}

describe('card zoom: where a gained triggered ability comes from', () => {
  it("Kira's counter trigger on Grizzly Bears names Kira, for both players", () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Kira, Great Glass-Spinner', 'Grizzly Bears'] }, defs: [KIRA] });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    for (const viewer of ['p1', 'p2']) {
      expect(granted(s, bears, viewer)).toEqual([
        'Ability gained from Kira, Great Glass-Spinner: Whenever Grizzly Bears becomes the target of a spell or ability for the first time each turn, counter that spell or ability.',
      ]);
    }
  });
});
