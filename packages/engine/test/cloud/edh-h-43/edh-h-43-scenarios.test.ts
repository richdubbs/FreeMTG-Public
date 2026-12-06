/**
 * Commander group F, round edh-h-43: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 509.1b, 609.4, 702.14c   "Enchanted creature gets +0/+2 and can block creatures with landwalk abilities as though they didn't have those abilities." (Street Savvy)
 *   CR 702.110a-b, 604.1, 613.1f "~ and other Human creatures you control have exploit. Whenever a creature you control exploits a non-Human creature, draw a card. If the exploited
 *                               creature had power 3 or greater, create a Treasure token." (Henry Wu, InGen Geneticist)
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, ObjectId } from '../../../src/index';
import { gameOf, hookpoints } from '../../../src/rules/hookpoints';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, findAll, scenario } from '../../m3/scenario';
import { declareAttackers, tweak, toDeclareAttackers } from '../../m4/helpers';
import { card, full, pt, resolveAll, settle } from '../cmd3/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;

describe('CR 509.1b, 609.4, 702.14c: "Enchanted creature gets +0/+2 and can block creatures with landwalk abilities as though they didn\'t have those abilities." (Street Savvy)', () => {
  const SAVVY = card('Test Street Wit', 'Enchantment — Aura', "Enchant creature\nEnchanted creature gets +0/+2 and can block creatures with landwalk abilities as though they didn't have those abilities.");
  const BOG = card('Test Bog Walker', 'Creature — Zombie', 'Swampwalk', ['2', '2']);
  const REEF = card('Test Reef Walker', 'Creature — Merfolk', 'Islandwalk', ['2', '2']);
  const PLAIN = card('Test Plain Walker', 'Creature — Human', '', ['2', '2']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const D = [SAVVY, BOG, REEF, PLAIN, BEAR];
  it('is full', () => expect(full(SAVVY), JSON.stringify(SAVVY.automation)).toBe(true));
  const canBlock = (s: GameState, blocker: ObjectId, attacker: ObjectId): boolean => hookpoints.canBlock(gameOf(s), blocker, attacker) === null;
  /** p1 attacks with both walkers; p2 controls two Bears (and Swamp and Island); the first Bear carries the Aura (p1's or p2's). */
  const start = (auraOf: 'p1' | 'p2'): { s: GameState; bog: ObjectId; reef: ObjectId; wearer: ObjectId; other: ObjectId } => {
    let s = scenario(['Swamp', 'Island'], { defs: D, p1: { battlefield: ['Test Bog Walker', 'Test Reef Walker'] }, p2: { battlefield: ['Test Bear', 'Test Bear', 'Swamp', 'Island'] } });
    s = advanceTo(s, 3, 'main1');
    const [wearer, other] = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear');
    const aura = auraOf;
    s = tweak(s, (t) => {
      // the Aura enters on the battlefield under `aura`'s control, attached to the first Bear
      const id = 'aura-1';
      t.defs['Test Street Wit'] = SAVVY;
      t.objects[id] = { ...t.objects[wearer!]!, id, defId: 'Test Street Wit', controller: aura, owner: aura, attachedTo: wearer!, counters: {}, damage: 0, tapped: false } as never;
      t.zones.battlefield.push(id);
    });
    const bog = on(s, 'Test Bog Walker');
    const reef = on(s, 'Test Reef Walker');
    s = declareAttackers(toDeclareAttackers(s), [[bog], [reef]]);
    return { s, bog, reef, wearer: wearer!, other: other! };
  };
  it('the enchanted creature gets +0/+2 and can block a swampwalker and an islandwalker; another creature of the same player still can\'t', () => {
    const { s, bog, reef, wearer, other } = start('p2');
    expect(pt(s, wearer)).toBe('2/4');
    expect(canBlock(s, wearer, bog)).toBe(true);
    expect(canBlock(s, wearer, reef)).toBe(true);
    expect(canBlock(s, other, bog)).toBe(false);
    expect(canBlock(s, other, reef)).toBe(false);
  });
  it('an Aura an opponent controls on your creature still lets that creature block (the creature\'s controller blocks)', () => {
    const { s, bog, wearer } = start('p1');
    expect(canBlock(s, wearer, bog)).toBe(true);
  });
  it('negative: a creature that is not enchanted can not block the walkers', () => {
    let s = advanceTo(scenario(['Swamp'], { defs: D, p1: { battlefield: ['Test Bog Walker'] }, p2: { battlefield: ['Test Bear', 'Swamp'] } }), 3, 'main1');
    s = declareAttackers(toDeclareAttackers(s), [[on(s, 'Test Bog Walker')]]);
    expect(canBlock(s, on(s, 'Test Bear'), on(s, 'Test Bog Walker'))).toBe(false);
  });
});

describe('CR 609.4, 702.14b-c: a permission naming one qualified landwalk waives only that one (review)', () => {
  const MIRE = card('Test Odd Mire', 'Enchantment', "Creatures with nonbasic landwalk can be blocked as though they didn't have nonbasic landwalk.");
  const REEF = card('Test Reef Walker', 'Creature — Merfolk', 'Islandwalk', ['2', '2']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  it('an islandwalker is still unblockable by a creature of a player with an Island', () => {
    let s = advanceTo(scenario(['Island'], { defs: [MIRE, REEF, BEAR], p1: { battlefield: ['Test Reef Walker', 'Test Odd Mire'] }, p2: { battlefield: ['Test Bear', 'Island'] } }), 3, 'main1');
    s = declareAttackers(toDeclareAttackers(s), [[on(s, 'Test Reef Walker')]]);
    expect(hookpoints.canBlock(gameOf(s), on(s, 'Test Bear'), on(s, 'Test Reef Walker')) === null).toBe(false);
  });
});

describe('CR 702.110a-b, 604.1: "~ and other Human creatures you control have exploit. Whenever a creature you control exploits a non-Human creature, draw a card. If the exploited creature had power 3 or greater, create a Treasure token." (Henry Wu)', () => {
  const WU = card('Test Gene Tinker', 'Legendary Creature — Human Scientist', 'Test Gene Tinker and other Human creatures you control have exploit.\nWhenever a creature you control exploits a non-Human creature, draw a card. If the exploited creature had power 3 or greater, create a Treasure token.', ['2', '2']);
  const HUMAN = card('Test Plain Human', 'Creature — Human', '', ['1', '1'], '{0}');
  const BEAR = card('Test Big Bear', 'Creature — Bear', '', ['3', '3']);
  const CUB = card('Test Small Cub', 'Creature — Bear', '', ['1', '1']);
  const KIN = card('Test Kin', 'Creature — Human', '', ['3', '3']);
  const GOBLIN = card('Test Goblin Mate', 'Creature — Goblin', '', ['1', '1'], '{0}');
  const D = [WU, HUMAN, BEAR, CUB, KIN, GOBLIN];
  it('both are full', () => expect(full(WU), JSON.stringify(WU.automation)).toBe(true));
  const kw = (s: GameState, id: ObjectId): boolean => hasKeyword(getChars(s, id)!, 'exploit');
  it('the Humans you control have exploit, and so does Henry Wu himself; a non-Human and an opponent\'s Human do not', () => {
    const s = scenario([], { defs: D, p1: { battlefield: ['Test Gene Tinker', 'Test Plain Human', 'Test Goblin Mate'] }, p2: { battlefield: ['Test Kin'] } });
    expect(kw(s, on(s, 'Test Gene Tinker'))).toBe(true);
    expect(kw(s, on(s, 'Test Plain Human'))).toBe(true);
    expect(kw(s, on(s, 'Test Goblin Mate'))).toBe(false);
    expect(kw(s, on(s, 'Test Kin'))).toBe(false);
  });
  /** Cast the Human from hand with Henry Wu in play; its exploit sacrifices `victim` (or nothing). */
  const exploit = (victim: string | null, mine = 'Test Plain Human'): GameState => {
    const s0 = scenario([], { defs: D, p1: { hand: [mine], battlefield: ['Test Gene Tinker', 'Test Big Bear', 'Test Small Cub', 'Test Kin'] } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, mine, 'hand', 'p1') });
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: victim !== null });
      else if (d.kind === 'chooseObjects') {
        const opts = (d as { options: ObjectId[] }).options;
        s = answer(s, { kind: 'chooseObjects', ids: victim === null ? [] : [opts.find((id) => nameOf(s, id) === victim)!] });
      } else s = settle(s);
    }
    return s;
  };
  const treasures = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  const hand = (s: GameState): number => s.zones.hand['p1']!.length;
  it('a non-Human with power 3 exploited: a card is drawn and a Treasure is created', () => {
    const before = hand(scenario([], { defs: D, p1: { hand: ['Test Plain Human'] } }));
    const s = exploit('Test Big Bear');
    expect(hand(s)).toBe(before - 1 + 1); // the Human left the hand, a card was drawn
    expect(treasures(s)).toBe(1);
  });
  it('a non-Human with power 1 exploited: a card is drawn, no Treasure', () => {
    const s = exploit('Test Small Cub');
    expect(treasures(s)).toBe(0);
    expect(hand(s)).toBe(hand(scenario([], { defs: D, p1: { hand: ['Test Plain Human'] } })));
  });
  it('negative: a Human exploited (power 3): nothing is drawn and no Treasure', () => {
    const s = exploit('Test Kin');
    expect(treasures(s)).toBe(0);
    expect(hand(s)).toBe(hand(scenario([], { defs: D, p1: { hand: ['Test Plain Human'] } })) - 1);
  });
  it('negative: nothing exploited: nothing happens', () => {
    const s = exploit(null);
    expect(treasures(s)).toBe(0);
  });
});
