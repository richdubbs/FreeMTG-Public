/**
 * edh-e-115 scenarios (Commander group E, copy-then-cast group): each new reading played through the engine with synthetic cards (invented names, design 6.10), with its negative case.
 * Rules (Comprehensive Rules 2026-09-25; cites from memory, listed as unverified in the record):
 *   CR 406.1, 608.2d, 707.12    "When this creature enters, exile three cards at random from your graveyard. Choose a noncreature, nonland card from among them and copy it. You may cast the copy without paying its mana cost." (Capricious Hellraiser)
 *   CR 701.20a, 707.12, 608.2c  "Target opponent reveals their hand. You may copy an instant or sorcery card in it. If you do, you may cast the copy without paying its mana cost." (Reversal of Fortune)
 */
import { describe, expect, it } from 'vitest';
import { answer, card, cast, drive, full, lifeOf, passBoth, resolveAll, scenario } from '../r3-cost/support';
import { type GameState } from '../../../src/index';

const P2 = { kind: 'player' as const, id: 'p2' };
const handNames = (s: GameState, p: string): string[] => s.zones.hand[p]!.map((id) => s.objects[id]!.defId).sort();

describe('CR 701.20a, 707.12: "Target opponent reveals their hand. You may copy an instant or sorcery card in it. If you do, you may cast the copy without paying its mana cost."', () => {
  const REV = card('Test Mirror Peek', 'Sorcery', 'Target opponent reveals their hand. You may copy an instant or sorcery card in it. If you do, you may cast the copy without paying its mana cost.');
  const BOLT = card('Test Peek Bolt', 'Instant', 'Test Peek Bolt deals 3 damage to target player.');
  const BEAR = card('Test Peek Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const setup = () => scenario([], { defs: [REV, BOLT, BEAR], p1: { hand: ['Test Mirror Peek'] }, p2: { hand: ['Test Peek Bolt', 'Test Peek Bear'] } });
  it('is automated', () => { expect(full(REV)).toBe(true); });
  /** The pending choice of the spells to cast (the copies made), answered with these option indexes. */
  const choose = (s: GameState, pickIdx: number[], script = {}): GameState => {
    const p = s.pending as unknown as { kind: string; options: string[]; max: number };
    expect(p.kind).toBe('chooseObjects');
    expect(p.max).toBe(1); // "a card": at most one copy
    return drive(answer(s, { kind: 'chooseObjects', ids: pickIdx.map((i) => p.options[i]!) }), script);
  };
  it('the copy of the instant is offered (one option: the creature is not copyable); casting it free deals 3 damage, and the opponent keeps both cards in hand', () => {
    let s = passBoth(cast(setup(), 'Test Mirror Peek', { targets: [[P2]] }));
    expect((s.pending as unknown as { options: string[] }).options.length).toBe(1);
    s = resolveAll(choose(s, [0], { targets: [[P2]] }));
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(handNames(s, 'p2')).toEqual(['Test Peek Bear', 'Test Peek Bolt']);
  });
  it('review (ruling 2004-12-01): the copy is created in and cast FROM the opponent\'s hand (castFrom otherHand), not from exile', () => {
    let s = passBoth(cast(setup(), 'Test Mirror Peek', { targets: [[P2]] }));
    const p = s.pending as unknown as { options: string[] };
    expect(s.zones.hand.p2!.includes(p.options[0]!)).toBe(true); // the copy sits in the opponent's hand with the original
    expect(s.objects[p.options[0]!]!.owner).toBe('p2'); // while it sits in that hand
    s = drive(answer(s, { kind: 'chooseObjects', ids: p.options }), { targets: [[P2]] });
    const top = s.objects[s.zones.stack[s.zones.stack.length - 1]!]!;
    expect(top.defId).toBe('Test Peek Bolt');
    expect(top.controller).toBe('p1');
    expect(top.stack?.castFrom).toBe('otherHand');
    expect(top.owner).toBe('p1'); // CR 112.2a: the copy is owned by the player who creates it and casts it
  });
  it('review (CR 112.2a): the spell cast is not \"a spell you don\'t own\" (you own the copy), though it comes from the opponent\'s hand', () => {
    const WATCH = card('Test Peek Watcher', 'Enchantment', 'Whenever you cast a spell you don\'t own, you gain 2 life.');
    const s0 = scenario([], { defs: [REV, BOLT, BEAR, WATCH], p1: { hand: ['Test Mirror Peek'], battlefield: ['Test Peek Watcher'] }, p2: { hand: ['Test Peek Bolt'] } });
    let s = passBoth(cast(s0, 'Test Mirror Peek', { targets: [[P2]] }));
    s = resolveAll(choose(s, [0], { targets: [[P2]] }));
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(20); // no life gained: the copy is owned by p1
  });
  it('the negative case: choosing no copy deals no damage and nothing leaves the hand', () => {
    let s = passBoth(cast(setup(), 'Test Mirror Peek', { targets: [[P2]] }));
    s = resolveAll(choose(s, []));
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(handNames(s, 'p2')).toEqual(['Test Peek Bear', 'Test Peek Bolt']);
  });
  it('the negative case: a hand with only a creature has nothing to copy (no choice comes up)', () => {
    const s0 = scenario([], { defs: [REV, BOLT, BEAR], p1: { hand: ['Test Mirror Peek'] }, p2: { hand: ['Test Peek Bear'] } });
    const s = passBoth(cast(s0, 'Test Mirror Peek', { targets: [[P2]] }));
    expect(s.pending?.kind).not.toBe('chooseObjects');
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(handNames(s, 'p2')).toEqual(['Test Peek Bear']);
  });
});

describe('CR 406.1, 608.2d, 707.12: "Exile three cards at random from your graveyard. Choose a noncreature, nonland card from among them and copy it. You may cast the copy without paying its mana cost."', () => {
  const HELL = card('Test Grave Mage', 'Creature — Wizard', 'When this creature enters, exile three cards at random from your graveyard. Choose a noncreature, nonland card from among them and copy it. You may cast the copy without paying its mana cost.', '{0}', ['1', '1']);
  const ZAP = card('Test Grave Zap', 'Sorcery', 'Test Grave Zap deals 4 damage to target player.');
  const BEAR = card('Test Grave Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const LAND = card('Test Grave Land', 'Land', '');
  const defs = [HELL, ZAP, BEAR, LAND];
  const exiledNames = (s: GameState): string[] => s.zones.exile.map((id) => s.objects[id]!.defId).sort();
  const graveNames = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => s.objects[id]!.defId).sort();
  it('is automated', () => { expect(full(HELL)).toBe(true); });
  it('all three cards are exiled; only the noncreature, nonland card is offered; its copy cast free deals 4 damage (the card stays exiled)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Grave Mage'], graveyard: ['Test Grave Zap', 'Test Grave Bear', 'Test Grave Land'] }, p2: {} });
    let s = passBoth(cast(s0, 'Test Grave Mage'));
    // the enters trigger resolves: the three cards are exiled at random, then the choice among them
    s = passBoth(s);
    expect(graveNames(s, 'p1')).toEqual([]);
    expect(s.pending?.kind).toBe('yesNo'); // the one card that fits is chosen; the copy may be cast
    expect((s.pending as unknown as { prompt: string }).prompt).toContain('Test Grave Zap');
    s = resolveAll(drive(s, { yes: [true], targets: [[P2]] }));
    expect(lifeOf(s, 'p2')).toBe(16);
    expect(exiledNames(s)).toEqual(['Test Grave Bear', 'Test Grave Land', 'Test Grave Zap']);
  });
  it('with two cards that fit, the player chooses which one to copy: the other one is left alone', () => {
    const FIZZ = card('Test Grave Fizz', 'Instant', 'Test Grave Fizz deals 1 damage to target player.');
    const s0 = scenario([], { defs: [...defs, FIZZ], p1: { hand: ['Test Grave Mage'], graveyard: ['Test Grave Zap', 'Test Grave Fizz', 'Test Grave Bear'] }, p2: {} });
    let s = passBoth(passBoth(cast(s0, 'Test Grave Mage')));
    const p = s.pending as unknown as { kind: string; options: string[] };
    expect(p.kind).toBe('chooseObjects');
    expect(p.options.map((id) => s.objects[id]!.defId).sort()).toEqual(['Test Grave Fizz', 'Test Grave Zap']);
    const fizz = p.options.find((id) => s.objects[id]!.defId === 'Test Grave Fizz')!;
    s = resolveAll(drive(answer(s, { kind: 'chooseObjects', ids: [fizz] }), { yes: [true], targets: [[P2]] }));
    expect(lifeOf(s, 'p2')).toBe(19);
  });
  it('the negative case: with only a creature and lands among the three, nothing can be copied and the cards are still exiled', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Grave Mage'], graveyard: ['Test Grave Land', 'Test Grave Bear', 'Test Grave Land'] }, p2: {} });
    let s = passBoth(passBoth(cast(s0, 'Test Grave Mage')));
    expect(s.pending?.kind).not.toBe('chooseObjects');
    s = resolveAll(s);
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(exiledNames(s)).toEqual(['Test Grave Bear', 'Test Grave Land', 'Test Grave Land']);
  });
  it('the negative case: with fewer than three cards in the graveyard, all of them are exiled and the card that fits is still offered and cast', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Grave Mage'], graveyard: ['Test Grave Zap', 'Test Grave Bear'] }, p2: {} });
    const s = passBoth(passBoth(cast(s0, 'Test Grave Mage')));
    expect(graveNames(s, 'p1')).toEqual([]);
    expect(exiledNames(s)).toEqual(['Test Grave Bear', 'Test Grave Zap', 'Test Grave Zap']); // the two cards and the copy made of the one that fits
    expect(s.pending?.kind).toBe('yesNo'); // the one card that fits is offered
    expect((s.pending as unknown as { prompt: string }).prompt).toContain('Test Grave Zap');
    const done = resolveAll(drive(s, { yes: [true], targets: [[P2]] }));
    expect(lifeOf(done, 'p2')).toBe(16);
  });
});
