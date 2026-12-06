/**
 * edh-k-39 (group E): "Whenever you cast your first spell during each of your turns, exile the top card of target opponent's library and create a Treasure token. Then you may cast the exiled card
 * without paying its mana cost if it's a spell with mana value less than the number of artifacts you control. If you don't cast it this way, you may cast it this turn." played with a synthetic
 * card (invented name), compiled by the game's default compiler. CR cites are from memory: unverified.
 *
 *   CR 601.2, 118.9, 202.3, 608.2c   the free cast is allowed only for a nonland card whose mana value is less than the artifacts counted as the effect resolves (the new Treasure included);
 *                                    "If you don't cast it this way" holds when the cast was declined or not allowed, and the card may then be cast for its cost until end of turn
 *   CR 305.1                         a land can't be cast
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, find, legal, pass, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const RASHMI = card('Test Rashmi', 'Legendary Creature — Elf Monkey', "Whenever you cast your first spell during each of your turns, exile the top card of target opponent's library and create a Treasure token. Then you may cast the exiled card without paying its mana cost if it's a spell with mana value less than the number of artifacts you control. If you don't cast it this way, you may cast it this turn.", ['2', '2'], '{0}');
const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{0}');
const CHEAP = card('Test Cheap Bear', 'Creature — Bear', '', ['1', '1'], '{1}');
const BIGGER = card('Test Third Bear', 'Creature — Bear', '', ['3', '3'], '{3}');
const BIG = card('Test Huge Bear', 'Creature — Bear', '', ['5', '5'], '{5}');
const FILL = card('Test Filler', 'Sorcery', 'You gain 1 life.', undefined, '{0}');
const FILL2 = card('Test Filler Two', 'Sorcery', 'You gain 1 life.', undefined, '{0}');

const DEFS = [RASHMI, TRINKET, CHEAP, BIGGER, BIG, FILL, FILL2];
const board = (top: string[], artifacts = 1, p2lands: string[] = []): GameState =>
  scenario(['Forest', 'Island'], {
    defs: DEFS,
    p1: { hand: ['Test Filler', 'Test Filler Two'], battlefield: ['Test Rashmi', ...Array(artifacts).fill('Test Trinket') as string[], 'Forest', 'Forest', 'Forest', 'Forest'] },
    p2: { library: [...top, ...p2lands] },
  });
const inExile = (s: GameState, name: string): ObjectId | undefined => s.zones.exile.find((id) => s.defs[s.objects[id]!.defId]!.name === name);
const onStackOrField = (s: GameState, name: string): boolean => [...s.zones.stack, ...s.zones.battlefield].some((id) => s.defs[s.objects[id]!.defId]!.name === name);
const treasures = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;

/** Cast the first spell, then resolve everything; the `yes` answers the "may cast it free" question. */
function run(s0: GameState, yes: boolean): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Filler', 'hand') });
  for (let guard = 0; guard < 40; guard++) {
    const d = s.pending;
    if (d === null || d === undefined) break;
    if (d.kind === 'priority') {
      if (s.zones.stack.length === 0) break;
      s = pass(s);
      continue;
    }
    if (d.kind === 'chooseTargets') { s = settle(s, { targets: [{ kind: 'player', id: 'p2' } as never] }); continue; }
    if (d.kind === 'yesNo') { s = settle(s, { yes }); continue; }
    s = settle(s);
  }
  return s;
}

describe('Test Rashmi: first spell each turn exiles an opponent\'s top card, makes a Treasure, may cast it free', () => {
  it('is fully automated', () => {
    expect(full(RASHMI), JSON.stringify(RASHMI.automation)).toBe(true);
  });
  it('a nonland card with mana value below the artifact count (counting the new Treasure) is cast free', () => {
    // one Trinket plus the new Treasure = 2 artifacts; the bear has mana value 1 < 2
    const s = run(board(['Test Cheap Bear']), true);
    expect(treasures(s)).toBe(1);
    expect(onStackOrField(s, 'Test Cheap Bear')).toBe(true);
    expect(inExile(s, 'Test Cheap Bear')).toBeUndefined();
  });
  it('a mana value above the artifact count gets no free cast and stays in exile', () => {
    // 2 artifacts (Trinket + Treasure), the bear has mana value 3 > 2
    const s = run(board(['Test Third Bear']), true);
    expect(onStackOrField(s, 'Test Third Bear')).toBe(false);
    expect(inExile(s, 'Test Third Bear')).toBeDefined();
  });
  it('mana value exactly equal to the artifact count is refused (strictly less than)', () => {
    const s = run(board(['Test Third Bear'], 2), true);
    // 2 Trinkets + Treasure = 3 artifacts, mana value 3 is not less than 3
    expect(onStackOrField(s, 'Test Third Bear')).toBe(false);
    expect(inExile(s, 'Test Third Bear')).toBeDefined();
  });
  it('one artifact more makes the same card castable free', () => {
    const s = run(board(['Test Third Bear'], 3), true);
    expect(onStackOrField(s, 'Test Third Bear')).toBe(true);
  });
  it('declining the free cast leaves the card in exile and it may be cast this turn for its cost', () => {
    const s = run(board(['Test Cheap Bear']), false);
    expect(onStackOrField(s, 'Test Cheap Bear')).toBe(false);
    const id = inExile(s, 'Test Cheap Bear')!;
    expect(id).toBeDefined();
    expect(legal(s, 'p1', 'cast').some((a) => (a as { object?: ObjectId; card?: ObjectId }).card === id || (a as { object?: ObjectId }).object === id)).toBe(true);
  });
  it('a card too expensive for the free cast may be cast this turn by paying its cost', () => {
    const s = run(board(['Test Third Bear']), true);
    const id = inExile(s, 'Test Third Bear')!;
    expect(id).toBeDefined();
    expect(legal(s, 'p1', 'cast').some((a) => (a as { card?: ObjectId; object?: ObjectId }).card === id || (a as { object?: ObjectId }).object === id)).toBe(true);
  });
  it('a land is not a spell: it stays in exile, is never offered, and the Treasure is still made', () => {
    const s = run(board(['Forest']), true);
    expect(treasures(s)).toBe(1);
    expect(s.zones.exile.length).toBe(1);
    expect(legal(s, 'p1', 'cast').some((a) => (a as { card?: ObjectId }).card === s.zones.exile[0] || (a as { object?: ObjectId }).object === s.zones.exile[0])).toBe(false);
  });
  it('the second spell of the turn does not trigger it again', () => {
    let s = run(board(['Test Cheap Bear', 'Test Third Bear']), true);
    const exiledBefore = s.zones.exile.length;
    const t0 = treasures(s);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Filler Two', 'hand') });
    for (let g = 0; g < 10 && s.zones.stack.length > 0; g++) s = settle(pass(s));
    expect(treasures(s)).toBe(t0);
    expect(s.zones.exile.length).toBe(exiledBefore);
  });
});

/**
 * Gandalf, Westward Voyager: "Whenever you cast a spell with mana value 5 or greater, each opponent reveals the top card of their library. If any of those cards shares a card type with that spell,
 * copy that spell, you may choose new targets for the copy, and each opponent draws a card. Otherwise, you draw a card." (CR 205.2a, 707.10, 601.2, 608.2c; unverified cites)
 */
const WIZ = card('Test Wayfarer', 'Legendary Creature — Human Wizard', 'Whenever you cast a spell with mana value 5 or greater, each opponent reveals the top card of their library. If any of those cards shares a card type with that spell, copy that spell, you may choose new targets for the copy, and each opponent draws a card. Otherwise, you draw a card.', ['3', '3'], '{0}');
const BIGELF = card('Test Big Elf', 'Creature — Elf', '', ['5', '5'], '{5}');
const MIDELF = card('Test Mid Elf', 'Creature — Elf', '', ['4', '4'], '{4}');
const ARTIFACT5 = card('Test Big Relic', 'Artifact', '', undefined, '{5}');
const OPPCREATURE = card('Test Opponent Bear', 'Creature — Bear', '', ['2', '2'], '{2}');
const ENCH = card('Test Opponent Aura Song', 'Enchantment', '', undefined, '{1}');

const wayfarer = (hand: string[], top: string[]): GameState =>
  scenario(['Forest'], {
    defs: [WIZ, BIGELF, MIDELF, ARTIFACT5, OPPCREATURE, ENCH],
    p1: { hand, battlefield: ['Test Wayfarer', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] },
    p2: { library: top },
  });
function castAndSettle(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand') });
  for (let guard = 0; guard < 60; guard++) {
    const d = s.pending;
    if (d === null || d === undefined) break;
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (d.kind === 'chooseTargets') { s = settle(s, { targets: [] }); continue; }
    if (d.kind === 'yesNo') { s = settle(s, { yes: false }); continue; }
    s = settle(s);
  }
  return s;
}
const handOf = (s: GameState, p: 'p1' | 'p2'): number => s.zones.hand[p]!.length;
const onField = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.defs[s.objects[id]!.defId]!.name === name).length;

describe('Gandalf, Westward Voyager (a synthetic Test Wayfarer): reveal, copy and draw or draw', () => {
  it('is fully automated', () => {
    expect(full(WIZ), JSON.stringify(WIZ.automation)).toBe(true);
  });
  it('a revealed card that shares a card type with the spell: the spell is copied and the opponent draws; the caster draws nothing', () => {
    const s0 = wayfarer(['Test Big Elf'], ['Test Opponent Bear']);
    const [h1, h2] = [handOf(s0, 'p1'), handOf(s0, 'p2')];
    const s = castAndSettle(s0, 'Test Big Elf');
    expect(onField(s, 'Test Big Elf')).toBe(2); // the creature spell and its token copy
    expect(handOf(s, 'p2')).toBe(h2 + 1);
    expect(handOf(s, 'p1')).toBe(h1 - 1); // only the spell left the hand
  });
  it('no revealed card shares a type: no copy, the caster draws instead and the opponent does not', () => {
    const s0 = wayfarer(['Test Big Elf'], ['Test Opponent Aura Song']);
    const [h1, h2] = [handOf(s0, 'p1'), handOf(s0, 'p2')];
    const s = castAndSettle(s0, 'Test Big Elf');
    expect(onField(s, 'Test Big Elf')).toBe(1);
    expect(handOf(s, 'p2')).toBe(h2);
    expect(handOf(s, 'p1')).toBe(h1 - 1 + 1);
  });
  it('a spell with mana value 4 does not trigger it', () => {
    const s0 = wayfarer(['Test Mid Elf'], ['Test Opponent Bear']);
    const [h1, h2] = [handOf(s0, 'p1'), handOf(s0, 'p2')];
    const s = castAndSettle(s0, 'Test Mid Elf');
    expect(onField(s, 'Test Mid Elf')).toBe(1);
    expect(handOf(s, 'p2')).toBe(h2);
    expect(handOf(s, 'p1')).toBe(h1 - 1);
  });
  it('the shared type is a card type of the SPELL: an artifact spell shares nothing with a revealed creature', () => {
    const s0 = wayfarer(['Test Big Relic'], ['Test Opponent Bear']);
    const [h1, h2] = [handOf(s0, 'p1'), handOf(s0, 'p2')];
    const s = castAndSettle(s0, 'Test Big Relic');
    expect(onField(s, 'Test Big Relic')).toBe(1);
    expect(handOf(s, 'p2')).toBe(h2);
    expect(handOf(s, 'p1')).toBe(h1);
  });
});
