/**
 * edh-k-47 scenarios (Commander lane edh-k): "At the beginning of each combat, you may have ~'s base power become equal to the total power of all stickers on permanents you control and its base toughness
 * become equal to those stickers' total toughness." (Ambassador Blorpityblorpboop) played through the engine with synthetic cards (invented names, design 6.10), with its negative cases.
 * Rules (Comprehensive Rules 2026-09-25; cites from memory, unverified):
 *   CR 123.8        a power and toughness sticker has printed power and toughness; art and ability stickers have none
 *   CR 611.2a, 611.2c   an effect of a resolved ability with no duration lasts; the amounts are set once, as it resolves
 *   CR 613.4b       base power and toughness setting (layer 7b)
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState, type ObjectId } from '../../../src/index';
import type { PlacedSticker } from '../../../src/types/state';
import { advanceTo, answer, card, find, full, passBoth, scenario } from '../r3-cost/support';

const ENVOY = card('Test Sticky Envoy', 'Legendary Creature — Alien', "At the beginning of each combat, you may have ~'s base power become equal to the total power of all stickers on permanents you control and its base toughness become equal to those stickers' total toughness.", '{0}', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const DEFS = [ENVOY, BEAR];
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id); return `${c.power}/${c.toughness}`; };
const sticker = (id: string, kind: PlacedSticker['kind'], power?: number, toughness?: number): PlacedSticker => ({ id, kind, stamp: 1, ...(power !== undefined ? { power } : {}), ...(toughness !== undefined ? { toughness } : {}) });

function world(): { s: GameState; envoy: ObjectId; bear: ObjectId; foe: ObjectId } {
  const s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Sticky Envoy', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
  const envoy = find(s, 'Test Sticky Envoy', 'battlefield', 'p1');
  const bear = find(s, 'Test Bear', 'battlefield', 'p1');
  const foe = find(s, 'Test Bear', 'battlefield', 'p2');
  // a power and toughness sticker on a sheet turns the layer 7b sticker effects on (statics/stickers.ts), so the sticker on the Envoy itself really sets its power and toughness before the trigger
  for (const pl of s.players) pl.stickers = [{ id: 'sheet', text: 'P/T', kind: 'powerToughness', power: 1, toughness: 1 }];
  return { s, envoy, bear, foe };
}
/** Move to the beginning of combat (the trigger goes on the stack) and answer the "may" yes or no, then let the stack resolve. */
function combat(s0: GameState, yes: boolean): GameState {
  let s = advanceTo(s0, s0.turn.number, 'beginCombat');
  for (let i = 0; i < 12; i++) {
    const p = s.pending;
    if (p && p.kind === 'yesNo') { s = answer(s, { kind: 'yesNo', yes }); continue; }
    if (s.zones.stack.length === 0) break;
    s = passBoth(s);
  }
  return s;
}

describe('CR 123.8, 611.2c, 613.4b: Ambassador Blorpityblorpboop (template eff.edhk47.mayHaveSelf.baseSticker.totals)', () => {
  it('is automated', () => { expect(full(ENVOY)).toBe(true); });
  it('the base power and toughness become the totals of the power and toughness stickers on the permanents you control (art stickers add nothing, an opponent\'s do not count)', () => {
    const { s: s0, envoy, bear, foe } = world();
    void foe;
    s0.objects[bear]!.kindStickers = [sticker('a', 'powerToughness', 3, 4), sticker('b', 'powerToughness', 1, 2), sticker('c', 'art')];
    s0.objects[envoy]!.kindStickers = [sticker('d', 'powerToughness', 2, 1)];
    s0.objects[foe]!.kindStickers = [sticker('e', 'powerToughness', 9, 9)];
    const s = combat(s0, true);
    expect(s.objects[envoy]).toBeDefined();
    // 3 + 1 + 2 = 6 power, 4 + 2 + 1 = 7 toughness; the effect is newer than the sticker on the Envoy itself (CR 613.7, latest timestamp wins)
    expect(pt(s0, envoy), 'before: its own sticker sets 2/1').toBe('2/1');
    expect(pt(s, envoy)).toBe('6/7');
  });
  it('declining ("you may") changes nothing', () => {
    const { s: s0, envoy, bear } = world();
    s0.objects[bear]!.kindStickers = [sticker('a', 'powerToughness', 3, 4)];
    const s = combat(s0, false);
    expect(pt(s, envoy)).toBe('1/1');
  });
  it('CR 611.2c: the amounts are set as the ability resolves; stickers added afterwards do not change them', () => {
    const { s: s0, envoy, bear } = world();
    s0.objects[bear]!.kindStickers = [sticker('a', 'powerToughness', 3, 4)];
    const s = combat(s0, true);
    expect(pt(s, envoy)).toBe('3/4');
    s.objects[bear]!.kindStickers = [sticker('a', 'powerToughness', 3, 4), sticker('b', 'powerToughness', 5, 5)];
    expect(pt(s, envoy)).toBe('3/4');
  });
  it('with no stickers on any permanent you control the total is 0: the base power and toughness become 0/0', () => {
    const { s: s0, envoy } = world();
    const s = combat(s0, true);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Sticky Envoy'), 'a 0/0 creature dies (CR 704.5f)').toBe(true);
  });
});
