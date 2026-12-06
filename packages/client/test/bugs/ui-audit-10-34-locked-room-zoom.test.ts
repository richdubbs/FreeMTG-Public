/**
 * A Room with locked doors (CR 709.5): a locked door has no name, mana cost or rules text, so a fully locked Room (blinked by Flicker of Fate, CR 709.5d)
 * has no abilities and no colors. The close-up says so through its door marker; it must not also claim that "an effect removed" its abilities or "an effect
 * changed its colors" (CR 613.1e-f), which no effect did. A Room with an unlocked door shows no such line either.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type OracleCard } from '@openmtg/engine';
import { charsOf } from '../../src/board/model';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { find, scenario } from '../prompts/harness';

const POOL = compileCard({"name":"Bottomless Pool // Locker Room","layout":"split","mana_cost":"{U} // {4}{U}","cmc":6,"type_line":"Enchantment — Room // Enchantment — Room","colors":["U"],"color_identity":["U"],"keywords":[],"oracle_id":"b9ac4856-5cdb-479f-b0f5-7fa0b232a5ff","card_faces":[{"name":"Bottomless Pool","mana_cost":"{U}","type_line":"Enchantment — Room","oracle_text":"When you unlock this door, return up to one target creature to its owner's hand.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)"},{"name":"Locker Room","mana_cost":"{4}{U}","type_line":"Enchantment — Room","oracle_text":"Whenever one or more creatures you control deal combat damage to a player, draw a card.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)"}]} as unknown as OracleCard);

function lines(unlocked: number[]): string[] {
  const s = scenario([], { p1: { battlefield: [POOL.id] }, defs: [POOL] });
  const id = find(s, POOL.id, 'battlefield', 'p1');
  (s.objects[id] as { unlocked?: number[] }).unlocked = unlocked;
  const v = viewFor(s, 'p2');
  const o = v.objects[id]!;
  return currentCharsLines(o, v.defs[o.defId]!, charsOf(v, o), v.chars?.[o.id]).map((l) => `${l.text} (${l.rule})`);
}

describe('the close-up of a Room with locked doors (CR 709.5)', () => {
  it('both doors locked: no "an effect removed them" and no "an effect changed its colors" line', () => {
    expect(lines([])).toEqual([]);
  });
  it('Bottomless Pool unlocked, Locker Room locked: nothing extra', () => {
    expect(lines([0])).toEqual([]);
  });
  it('Locker Room unlocked, Bottomless Pool locked: nothing extra', () => {
    expect(lines([1])).toEqual([]);
  });
});
