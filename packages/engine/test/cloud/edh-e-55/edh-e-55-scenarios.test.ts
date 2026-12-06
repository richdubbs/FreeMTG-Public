/**
 * Group E, round edh-e-55 (group turns-phases, second batch): the round's readings and engine changes played through the engine with synthetic cards (invented names), compiled
 * by the game's default compiler. Alice (p1) is the active player of turn 1. CR cites are from memory of the 2026-09-25 rules (unverified).
 *
 *   CR 400.7, 603.7, 608.2c         "Exile all nonland permanents target player controls. Return the exiled cards to the battlefield under their owner's control at the beginning of the next end step." (Sudden Disappearance)
 *   CR 701.19c, 608.2c              "Whenever ~ attacks and isn't blocked, you may sacrifice it. If you do, destroy target creature defending player controls. It can't be regenerated." (Necrite)
 *   CR 400.7, 601.2a, 603.4         "At the beginning of the next end step, if you haven't cast the card, return it to its owner's hand." (Psychic Theft, Planeswalker's Mischief)
 *   CR 504.1, 121.2                 "Whenever you draw your first card during each of your draw steps, draw a card." (Wiretapping)
 *   CR 614.10, 603.7, 504.1         "... return it to the battlefield ... at the beginning of the next end step and you skip your next draw step." (Molten Firebird)
 *   CR 701.26a, 502.3, 608.2c       "When ~ enters, tap it and target creature an opponent controls. They don't untap during their controllers' next untap steps." (Dragon Turtle)
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import type { ZoneKind } from '../../../src/types/state';
import { act, advanceTo, answer, find, findAll, scenario } from '../../m3/scenario';
import { attackWith, card, cast, full, resolveAll, settle } from '../cmd3/helpers';

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
/** How many cards of this name this player owns in this zone (a card that changes zone is a new object, CR 400.7: ids are not followed). */
const count = (s: GameState, name: string, zone: ZoneKind, player = 'p2'): number => findAll(s, name, zone, player).length;

// ---- Sudden Disappearance ----------------------------------------------------------------------------------------------------------------------------------------
const VANISH = card('Test Vanish', 'Instant', "Exile all nonland permanents target player controls. Return the exiled cards to the battlefield under their owner's control at the beginning of the next end step.");
const FOREST = card('Test Forest', 'Basic Land — Forest', '');
describe('CR 400.7, 603.7: "Exile all nonland permanents target player controls. Return the exiled cards ... at the beginning of the next end step."', () => {
  it('is automated; the nonland permanents leave and come back at the end step, a land stays all along, and what the other player controls is not touched (negative)', () => {
    expect(full(VANISH)).toBe(true);
    const s0 = scenario([], { defs: [VANISH, BEAR, FOREST], p1: { hand: ['Test Vanish'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Bear', 'Test Forest'] } });
    const s1 = resolveAll(cast(s0, 'Test Vanish', { targets: [{ kind: 'player', id: 'p2' }] }), { targets: [{ kind: 'player', id: 'p2' }] });
    expect(count(s1, 'Test Bear', 'exile')).toBe(2);
    expect(count(s1, 'Test Forest', 'battlefield')).toBe(1);
    expect(count(s1, 'Test Bear', 'battlefield', 'p1')).toBe(1);
    const s2 = advanceTo(s1, 2, 'upkeep');
    expect(count(s2, 'Test Bear', 'battlefield')).toBe(2);
    expect(count(s2, 'Test Bear', 'exile')).toBe(0);
    expect(count(s2, 'Test Forest', 'battlefield')).toBe(1);
  });
});

// ---- Necrite ---------------------------------------------------------------------------------------------------------------------------------------------------
const CUTTER = card('Test Cutter', 'Creature — Assassin', "Whenever ~ attacks and isn't blocked, you may sacrifice it. If you do, destroy target creature defending player controls. It can't be regenerated.", ['1', '1']);
describe("CR 701.19c, 608.2c: \"If you do, destroy target creature defending player controls. It can't be regenerated.\"", () => {
  it('is automated; the regeneration rider is inside the "if you do" step', () => {
    expect(full(CUTTER)).toBe(true);
    const json = JSON.stringify(CUTTER.faces[0]!.abilities);
    expect(json).toContain('"regeneration":"cant"');
    expect(json.indexOf('"regeneration":"cant"')).toBeGreaterThan(json.indexOf('"op":"destroy"'));
  });
  const setup = () => scenario([], { defs: [CUTTER, BEAR], p1: { battlefield: ['Test Cutter'] }, p2: { battlefield: ['Test Bear'] } });
  it('unblocked and sacrificed: the opponent\'s creature is destroyed; declined: nothing is sacrificed or destroyed (negative)', () => {
    for (const yes of [true, false]) {
      const s0 = setup();
      const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
      const cutter = find(s0, 'Test Cutter', 'battlefield', 'p1');
      let a = attackWith(s0, [cutter]);
      if (a.pending?.kind === 'declareBlockers') a = answer(a, { kind: 'declareBlockers', blocks: [] });
      const s1 = resolveAll(a, { yes, targets: [{ kind: 'object', id: bear }] });
      expect(count(s1, 'Test Bear', 'graveyard') === 1, `yes=${yes}`).toBe(yes);
      expect(count(s1, 'Test Cutter', 'graveyard', 'p1') === 1, `sacrificed yes=${yes}`).toBe(yes);
    }
  });
});

// ---- Psychic Theft ---------------------------------------------------------------------------------------------------------------------------------------------
const THEFT = card('Test Theft', 'Sorcery', "Target player reveals their hand. You choose an instant or sorcery card from it and exile that card. You may cast that card for as long as it remains exiled. At the beginning of the next end step, if you haven't cast the card, return it to its owner's hand.");
const SPARK = card('Test Spark', 'Instant', '');
describe("CR 400.7, 601.2a, 603.4: \"At the beginning of the next end step, if you haven't cast the card, return it to its owner's hand.\"", () => {
  const setup = () => scenario([], { defs: [THEFT, SPARK], p1: { hand: ['Test Theft'] }, p2: { hand: ['Test Spark'] } });
  it('is automated; a card not cast goes back to its owner\'s hand at the end step', () => {
    expect(full(THEFT)).toBe(true);
    const s0 = setup();
    const spark = find(s0, 'Test Spark', 'hand', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Theft', { targets: [{ kind: 'player', id: 'p2' }] }), { targets: [{ kind: 'player', id: 'p2' }], objects: [spark] });
    expect(count(s1, 'Test Spark', 'exile')).toBe(1);
    const s2 = advanceTo(s1, 2, 'upkeep');
    expect(count(s2, 'Test Spark', 'hand')).toBe(1);
    expect(count(s2, 'Test Spark', 'exile')).toBe(0);
  });
  it('negative: a card that was cast is not returned to the hand at the end step', () => {
    const s0 = setup();
    const spark = find(s0, 'Test Spark', 'hand', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Theft', { targets: [{ kind: 'player', id: 'p2' }] }), { targets: [{ kind: 'player', id: 'p2' }], objects: [spark] });
    const s2 = resolveAll(settle(act(s1, { type: 'cast', player: 'p1', card: find(s1, 'Test Spark', 'exile', 'p2') })));
    const s3 = advanceTo(s2, 2, 'upkeep');
    expect(count(s3, 'Test Spark', 'hand')).toBe(0);
    expect(count(s3, 'Test Spark', 'graveyard')).toBe(1);
  });
});

describe("review fix: \"if you haven't cast it\" is read only for a card an earlier instruction exiled", () => {
  it('a card still in a library or a hand is never "still in exile": those wordings stay not fully automated', () => {
    expect(full(card('Test Seer', 'Enchantment', "At the beginning of your upkeep, look at the top card of your library. You may cast it this turn. At the beginning of the next end step, if you haven't cast it, put it into your graveyard."))).toBe(false);
    expect(full(card('Test Peek', 'Sorcery', "Target opponent reveals their hand. You choose a nonland card from it. You may cast that card this turn. At the beginning of the next end step, if you haven't cast the card, that player discards it."))).toBe(false);
  });
});

// ---- Wiretapping -----------------------------------------------------------------------------------------------------------------------------------------------
const WIRE = card('Test Wire', 'Enchantment', 'Whenever you draw your first card during each of your draw steps, draw a card.');
const DRAWER = card('Test Drawer', 'Instant', 'Draw a card.');
describe('CR 504.1, 121.2: "Whenever you draw your first card during each of your draw steps, draw a card."', () => {
  it('is automated; the draw step\'s card draws a second one, and a card drawn outside the draw step does not (negative)', () => {
    expect(full(WIRE)).toBe(true);
    const s0 = scenario([], { defs: [WIRE, DRAWER], p1: { battlefield: ['Test Wire'], hand: ['Test Drawer'] } });
    const before = (s0.zones.hand['p1'] ?? []).length;
    const t3 = advanceTo(s0, 3, 'main1'); // p1's turn 3: the draw step drew a card and the trigger drew another
    expect((t3.zones.hand['p1'] ?? []).length).toBe(before + 2);
    const s1 = resolveAll(cast(s0, 'Test Drawer'));
    expect((s1.zones.hand['p1'] ?? []).length).toBe(before); // one card cast, one drawn, no extra
  });
});

// ---- Molten Firebird ---------------------------------------------------------------------------------------------------------------------------------------------
const PHOENIX = card('Test Phoenix', 'Creature — Phoenix', "Flying\nWhen ~ dies, return it to the battlefield under its owner's control at the beginning of the next end step and you skip your next draw step.", ['2', '2']);
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');
describe('CR 614.10, 603.7, 504.1: "... at the beginning of the next end step and you skip your next draw step."', () => {
  it('is automated; it returns at the end step and its controller skips the next draw step (not the one after)', () => {
    expect(full(PHOENIX)).toBe(true);
    const s0 = scenario([], { defs: [PHOENIX, KILL], p1: { battlefield: ['Test Phoenix'], hand: ['Test Kill'] } });
    const bird = find(s0, 'Test Phoenix', 'battlefield', 'p1');
    const s1 = resolveAll(cast(s0, 'Test Kill', { targets: [{ kind: 'object', id: bird }] }), { targets: [{ kind: 'object', id: bird }] });
    expect(count(s1, 'Test Phoenix', 'battlefield', 'p1')).toBe(0);
    const s2 = advanceTo(s1, 2, 'upkeep');
    expect(count(s2, 'Test Phoenix', 'battlefield', 'p1')).toBe(1);
    const handNow = (s2.zones.hand['p1'] ?? []).length;
    expect((advanceTo(s2, 3, 'main1').zones.hand['p1'] ?? []).length).toBe(handNow); // the turn-3 draw step is skipped
    expect((advanceTo(s2, 5, 'main1').zones.hand['p1'] ?? []).length).toBe(handNow + 1); // the one after is not (turn 5)
  });
});

// ---- Dragon Turtle -------------------------------------------------------------------------------------------------------------------------------------------------
const TURTLE = card('Test Turtle', 'Creature — Turtle', "When ~ enters, tap it and up to one target creature an opponent controls. They don't untap during their controllers' next untap steps.", ['3', '3']);
describe("CR 701.26a, 502.3, 608.2c: \"tap it and up to one target creature an opponent controls. They don't untap during their controllers' next untap steps.\"", () => {
  it('is automated; both are tapped and each stays tapped through its controller\'s next untap step, then untaps', () => {
    expect(full(TURTLE)).toBe(true);
    const s0 = scenario([], { defs: [TURTLE, BEAR], p1: { hand: ['Test Turtle'] }, p2: { battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Turtle', { targets: [{ kind: 'object', id: bear }] }), { targets: [{ kind: 'object', id: bear }] });
    const turtle = find(s1, 'Test Turtle', 'battlefield', 'p1');
    expect(s1.objects[turtle]!.tapped).toBe(true);
    expect(s1.objects[bear]!.tapped).toBe(true);
    const t2 = advanceTo(s1, 2, 'draw'); // p2's untap step: the bear does not untap
    expect(t2.objects[bear]!.tapped).toBe(true);
    const t3 = advanceTo(s1, 3, 'draw'); // p1's untap step: the turtle does not untap
    expect(t3.objects[turtle]!.tapped).toBe(true);
    expect(advanceTo(s1, 4, 'draw').objects[bear]!.tapped).toBe(false); // p2's next untap step: it untaps
    expect(advanceTo(s1, 5, 'draw').objects[turtle]!.tapped).toBe(false);
  });
  it('negative: with no target chosen only the turtle is tapped and held', () => {
    const s0 = scenario([], { defs: [TURTLE, BEAR], p1: { hand: ['Test Turtle'] }, p2: { battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s1 = resolveAll(cast(s0, 'Test Turtle', { targets: [] }), { targets: [] });
    expect(s1.objects[bear]!.tapped).toBe(false);
    expect(s1.objects[find(s1, 'Test Turtle', 'battlefield', 'p1')]!.tapped).toBe(true);
  });
});
