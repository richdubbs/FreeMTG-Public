/**
 * A token copy of a Room (Mythos of Illuna on Bottomless Pool // Locker Room, CR 707.2, 709.5b, 709.5d) enters with both doors locked: it has no name,
 * mana cost or text and is colorless by the rules. Its marker strip must not say "Color now: colorless" and its close-up must not blame an effect, as for
 * the card itself (a locked Room is colorless because its doors are locked, not because an effect changed it). The original keeps its blue door.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { charsOf, copiedFaceOf } from '../../src/board/model';
import { changedColorText } from '../../src/board/colorMarker';
import { currentCharsLines } from '../../src/cards/objectStatus';
import { answer, castAuto, find, pass, scenario } from '../prompts/harness';

const POOL = compileCard({"name":"Bottomless Pool // Locker Room","layout":"split","mana_cost":"{U} // {4}{U}","cmc":6,"type_line":"Enchantment — Room // Enchantment — Room","colors":["U"],"color_identity":["U"],"keywords":[],"oracle_id":"b9ac4856-5cdb-479f-b0f5-7fa0b232a5ff","card_faces":[{"name":"Bottomless Pool","mana_cost":"{U}","type_line":"Enchantment — Room","oracle_text":"When you unlock this door, return up to one target creature to its owner's hand.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)"},{"name":"Locker Room","mana_cost":"{4}{U}","type_line":"Enchantment — Room","oracle_text":"Whenever one or more creatures you control deal combat damage to a player, draw a card.\n(You may cast either half. That door unlocks on the battlefield. As a sorcery, you may pay the mana cost of a locked door to unlock it.)"}]} as unknown as OracleCard);
const MYTHOS = compileCard({ name: 'Test Mythos', layout: 'normal', mana_cost: '{1}', type_line: 'Sorcery', colors: [], oracle_text: "Create a token that's a copy of target permanent." } as OracleCard);

function copied(): { s: GameState; token: string; original: string } {
  const s0 = scenario([], { defs: [POOL, MYTHOS], p1: { hand: ['Test Mythos'], battlefield: ['Plains', 'Plains', POOL.id], library: ['Plains', 'Plains'] } });
  const original = find(s0, POOL.id, 'battlefield', 'p1');
  (s0.objects[original] as { unlocked?: number[] }).unlocked = [0];
  let s = castAuto(s0, 'Test Mythos');
  for (let i = 0; i < 10 && s.pending; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: original }] });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
  expect(token).toBeDefined();
  return { s, token, original };
}

describe('a token copy of a Room with its doors locked', () => {
  it('no "Color now" marker and no "an effect" line, for both players; the original Room shows none either', () => {
    const { s, token, original } = copied();
    for (const p of ['p1', 'p2'] as const) {
      const v = viewFor(s, p);
      for (const id of [token, original]) {
        const o = v.objects[id]!;
        expect(changedColorText(v, o)).toBeNull();
        expect(currentCharsLines(o, v.defs[o.defId]!, charsOf(v, o), v.chars?.[o.id], copiedFaceOf(v, o)).map((l) => l.text)).toEqual([]);
      }
    }
  });
});
