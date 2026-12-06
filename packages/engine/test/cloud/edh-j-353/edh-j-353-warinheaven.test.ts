/**
 * Round edh-j-353: The War in Heaven's third chapter, played through the engine with synthetic cards (the printed wording), compiled by the game's default compiler.
 *
 *   CR 115.1, 601.2c, 202.3, 122.6, 205.1b, 613.1d, 715.2c   "III -- Choose up to three target creature cards with total mana value 8 or less in your graveyard. Return each of them to the battlefield with a necrodermis counter on it.
 *                                                            They're artifacts in addition to their other types." (the targets together stay within the total; each returned card gets the counter and the type)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type ObjectId } from '../../../src/index';
import { act, answer } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
}
const SAGA = card('Test Heaven', 'Enchantment — Saga', "(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI -- Draw a card.\nII -- Mill a card.\nIII -- Choose up to three target creature cards with total mana value 8 or less in your graveyard. Return each of them to the battlefield with a necrodermis counter on it. They're artifacts in addition to their other types.");
const BIG = card('Test Big Ghoul', 'Creature — Zombie', '', '{3}', ['2', '2']);
const MID = card('Test Mid Ghoul', 'Creature — Zombie', '', '{2}', ['1', '1']);
const defs = [SAGA, BIG, MID];

/** The game starts at the first main phase: the Saga with two lore counters gets its third and chapter III is put on the stack, its targets asked. */
function toChapter(): GameState {
  return mpScenario({ defs, zones: { p1: { battlefield: [{ name: 'Test Heaven', counters: { lore: 2 } }], graveyard: ['Test Big Ghoul', 'Test Big Ghoul', 'Test Big Ghoul', 'Test Mid Ghoul'] } } });
}

describe('The War in Heaven: chapter III', () => {
  it('is automated', () => expect(SAGA.automation.level).toBe('full'));
  it('the targets together stay within total mana value 8: three {3} creatures are refused, two of them and the {2} one are accepted; each returns with a counter and as an artifact', () => {
    const s0 = toChapter();
    expect(s0.pending?.kind).toBe('chooseTargets');
    const yard = s0.zones.graveyard['p1']!;
    const bigs = yard.filter((id) => s0.objects[id]!.defId === 'Test Big Ghoul');
    const mid = yard.find((id) => s0.objects[id]!.defId === 'Test Mid Ghoul')!;
    const pick = (ids: ObjectId[]) => ({ kind: 'chooseTargets', targets: ids.map((id) => ({ kind: 'object', id })) }) as never;
    expect(() => answer(s0, pick(bigs))).toThrow(); // 3 + 3 + 3 = 9 > 8
    const s1 = answer(s0, pick([bigs[0]!, bigs[1]!, mid])); // 3 + 3 + 2 = 8
    let s = s1;
    for (let g = 0; g < 30 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; g++) s = act(s, { type: 'pass', player: s.pending.player });
    const back = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Big Ghoul' || s.objects[id]!.defId === 'Test Mid Ghoul');
    expect(back).toHaveLength(3);
    for (const id of back) {
      expect(s.objects[id]!.counters['necrodermis']).toBe(1);
      expect(getChars(s, id)!.types).toContain('Artifact');
      expect(getChars(s, id)!.types).toContain('Creature');
    }
  });
});
