/**
 * edh-f-16 (Commander group F, round edh-f-16): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 101.4, 608.2d, 701.24a   "Each player chooses up to seven cards in their hand, then shuffles the rest into their library." (Worldpurge)
 *   CR 701.20a, 118.12, 119.4   "Reveal the top three cards of your library. For each of those cards, put that card into your hand unless any opponent pays 3 life. Then exile
 *                               the rest." (Sword-Point Diplomacy)
 *   CR 401.4, 701.23a, 400.3    "Target opponent puts the cards from their hand on top of their library. Search that player's library for that many cards. The player puts
 *                               those cards into their hand, then shuffles." (Head Games)
 *   CR 701.20a, 608.2d, 205.2a  "Reveal the cards in your library. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card. You put the
 *                               chosen cards into your hand. Then shuffle." (Guided Passage)
 *   CR 701.9a, 701.20a, 608.2c  "Discard any number of cards. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way. That player
 *                               discards those cards." (Last Rites)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId);
const hand = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]!).sort();
const inLibrary = (s: GameState, p: string, name: string): number => s.zones.library[p]!.filter((id) => s.objects[id]!.defId === name).length;

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5'], '{2}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '6'], '{4}');
const CHARM = card('Test Charm', 'Sorcery', 'Draw a card.');

describe('CR 101.4, 608.2d, 701.24a: "Each player chooses up to two cards in their hand, then shuffles the rest into their library."', () => {
  const PURGE = card('Test Purge', 'Sorcery', 'Each player chooses up to two cards in their hand, then shuffles the rest into their library.');
  const game = (): GameState => scenario([], { defs: [PURGE, BEAR, OGRE, CHARM], p1: { hand: ['Test Purge', 'Test Bear', 'Test Ogre', 'Test Charm'] }, p2: { hand: ['Test Bear', 'Test Ogre', 'Test Ogre'] } });
  /** Each player keeps the cards named in `keep[player]` (only cards of their own hand may be offered, at most two taken). */
  const cast = (keep: Record<string, string[]>): GameState => {
    const s0 = game();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Purge', 'hand', 'p1') });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') {
        const d = p as unknown as { options: ObjectId[]; min: number; max: number };
        expect(d.options.every((id) => s.objects[id]!.owner === p.player && s.objects[id]!.zone === 'hand')).toBe(true);
        expect(d.min).toBe(0);
        expect(d.max).toBe(2);
        const want = [...keep[p.player]!];
        const ids = d.options.filter((id) => { const k = want.indexOf(s.objects[id]!.defId); if (k < 0) return false; want.splice(k, 1); return true; });
        s = answer(s, { kind: 'chooseObjects', ids });
      } else s = settle(s);
    }
    return s;
  };
  it('is full', () => expect(full(PURGE)).toBe(true));
  it('each player keeps the cards they chose (up to two) and every other card of their hand is shuffled into their own library', () => {
    const s = cast({ p1: ['Test Bear', 'Test Ogre'], p2: ['Test Ogre'] });
    expect(hand(s, 'p1')).toEqual(['Test Bear', 'Test Ogre']);
    expect(inLibrary(s, 'p1', 'Test Charm')).toBe(1);
    expect(hand(s, 'p2')).toEqual(['Test Ogre']);
    expect(inLibrary(s, 'p2', 'Test Bear')).toBe(1);
    expect(inLibrary(s, 'p2', 'Test Ogre')).toBe(1);
    expect(inLibrary(s, 'p1', 'Test Ogre')).toBe(0);
  });
  it('a player who chooses nothing shuffles their whole hand away', () => {
    const s = cast({ p1: [], p2: ['Test Bear', 'Test Ogre'] });
    expect(hand(s, 'p1')).toEqual([]);
    expect(inLibrary(s, 'p1', 'Test Bear') + inLibrary(s, 'p1', 'Test Ogre') + inLibrary(s, 'p1', 'Test Charm')).toBe(3);
    expect(hand(s, 'p2')).toEqual(['Test Bear', 'Test Ogre']);
  });
});

describe('CR 701.20a, 118.12, 119.4, 406.1: "Reveal the top three cards of your library. For each of those cards, put that card into your hand unless any opponent pays 3 life. Then exile the rest."', () => {
  const PARLEY = card('Test Parley', 'Sorcery', 'Reveal the top three cards of your library. For each of those cards, put that card into your hand unless any opponent pays 3 life. Then exile the rest.');
  const game = (): GameState => scenario([], { defs: [PARLEY, BEAR, OGRE, CHARM], p1: { hand: ['Test Parley'], library: ['Test Bear', 'Test Ogre', 'Test Charm', 'Test Bear'] } });
  const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  /** The opponent answers the payment offers in order with `pays`. */
  const cast = (pays: boolean[]): GameState => {
    const s0 = game();
    const answers = [...pays];
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Parley', 'hand', 'p1') });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') { expect(p.player).toBe('p2'); s = answer(s, { kind: 'yesNo', yes: answers.shift()! }); }
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) }); // you order the cards (CR 608.2f)
      else s = settle(s);
    }
    expect(answers).toEqual([]);
    return s;
  };
  const exiledNames = (s: GameState): string[] => names(s, s.zones.exile).sort();
  it('is full', () => expect(full(PARLEY)).toBe(true));
  it('nobody pays: all three cards go to your hand, nothing is exiled, the fourth card stays', () => {
    const s = cast([false, false, false]);
    expect(hand(s, 'p1')).toEqual(['Test Bear', 'Test Charm', 'Test Ogre']);
    expect(exiledNames(s)).toEqual([]);
    expect(life(s, 'p2')).toBe(20);
    expect(s.objects[s.zones.library['p1']![0]!]!.defId).toBe('Test Bear');
  });
  it('the opponent pays for the first and the third card (asked once per card): those two are exiled, the second goes to your hand, 6 life is paid', () => {
    const s = cast([true, false, true]);
    expect(hand(s, 'p1').length).toBe(1);
    expect(exiledNames(s).length).toBe(2);
    expect([...hand(s, 'p1'), ...exiledNames(s)].sort()).toEqual(['Test Bear', 'Test Charm', 'Test Ogre']);
    expect(life(s, 'p2')).toBe(14);
    // review: before each offer the log names the card it is about
    expect(s.log.filter((l) => /^Test Parley: next, Test (Bear|Ogre|Charm)\.$/.test(l.text)).length).toBe(3);
  });
});

describe('CR 401.4, 701.23a, 400.3, 701.24a: "Target opponent puts the cards from their hand on top of their library. Search that player\'s library for that many cards. The player puts those cards into their hand, then shuffles."', () => {
  const GAMES = card('Test Mind Trick', 'Sorcery', 'Target opponent puts the cards from their hand on top of their library. Search that player\'s library for that many cards. The player puts those cards into their hand, then shuffles.');
  const game = (theirHand: string[]): GameState => scenario([], { defs: [GAMES, BEAR, OGRE, CHARM], p1: { hand: ['Test Mind Trick', 'Test Bear'] }, p2: { hand: theirHand, library: ['Test Charm'] } });
  /** You take Plains for the opponent's new hand whenever offered (the worst cards of their library). */
  const cast = (theirHand: string[]): { s: GameState; asked: { chooser: string; min: number; max: number; owners: string[] }[] } => {
    const s0 = game(theirHand);
    const asked: { chooser: string; min: number; max: number; owners: string[] }[] = [];
    let s = answer(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mind Trick', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' } as TargetChoice] });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else if (p.kind === 'chooseObjects') {
        const d = p as unknown as { options: ObjectId[]; min: number; max: number };
        asked.push({ chooser: p.player, min: d.min, max: d.max, owners: [...new Set(d.options.map((id) => s.objects[id]!.owner))] });
        s = answer(s, { kind: 'chooseObjects', ids: d.options.filter((id) => s.objects[id]!.defId === 'Plains').slice(0, d.max) });
      } else s = settle(s);
    }
    return { s, asked };
  };
  it('is full', () => expect(full(GAMES)).toBe(true));
  it('you choose exactly as many cards of the opponent\'s library as they had in hand; those become their hand; their old hand is in their library; your hand is untouched', () => {
    const { s, asked } = cast(['Test Bear', 'Test Ogre', 'Test Ogre']);
    expect(asked).toEqual([{ chooser: 'p1', min: 3, max: 3, owners: ['p2'] }]);
    expect(hand(s, 'p2')).toEqual(['Plains', 'Plains', 'Plains']);
    expect(inLibrary(s, 'p2', 'Test Ogre')).toBe(2);
    expect(inLibrary(s, 'p2', 'Test Bear')).toBe(1);
    expect(hand(s, 'p1')).toEqual(['Test Bear']);
  });
  it('an opponent with no cards in hand gets none', () => {
    const { s } = cast([]);
    expect(hand(s, 'p2')).toEqual([]);
  });
});

describe('CR 701.20a, 608.2d, 205.2a, 701.24a: "Reveal the cards in your library. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card. You put the chosen cards into your hand. Then shuffle."', () => {
  const PASSAGE = card('Test Passage', 'Sorcery', 'Reveal the cards in your library. An opponent chooses from among them a creature card, a land card, and a noncreature, nonland card. You put the chosen cards into your hand. Then shuffle.');
  const game = (library: string[]): GameState => scenario([], { defs: [PASSAGE, BEAR, OGRE, CHARM], p1: { hand: ['Test Passage'], library }, p2: { library: ['Test Ogre'] } });
  /** The opponent takes the first card offered each time; records who chose and what kinds were offered. */
  const cast = (library: string[]): { s: GameState; asked: { chooser: string; kinds: string[] }[] } => {
    const s0 = game(library);
    const asked: { chooser: string; kinds: string[] }[] = [];
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Passage', 'hand', 'p1') });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') {
        const d = p as unknown as { options: ObjectId[] };
        expect(d.options.every((id) => s.objects[id]!.owner === 'p1' && s.objects[id]!.zone === 'library')).toBe(true);
        asked.push({ chooser: p.player, kinds: [...new Set(d.options.map((id) => s.objects[id]!.defId))].sort() });
        s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, 1) });
      } else s = settle(s);
    }
    return { s, asked };
  };
  it('is full', () => expect(full(PASSAGE)).toBe(true));
  it('the opponent chooses one creature card, one land card and one other card from YOUR library; those three go to your hand', () => {
    const { s, asked } = cast(['Test Bear', 'Test Ogre', 'Test Charm']);
    // (the one noncreature, nonland card is no choice: the engine takes it without asking)
    expect(asked).toEqual([{ chooser: 'p2', kinds: ['Test Bear', 'Test Ogre'] }, { chooser: 'p2', kinds: ['Plains'] }]);
    expect(hand(s, 'p1')).toEqual(['Plains', 'Test Bear', 'Test Charm']);
    expect(inLibrary(s, 'p1', 'Test Ogre')).toBe(1);
  });
  it('a kind your library does not hold gives no card: the other kinds still do', () => {
    const { s } = cast(['Test Bear']);
    expect(hand(s, 'p1')).toEqual(['Plains', 'Test Bear']);
  });
});

describe('CR 701.9a, 701.20a, 608.2c, 608.2d: "Discard any number of cards. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way. That player discards those cards."', () => {
  const RITES = card('Test Rites', 'Sorcery', 'Discard any number of cards. Target player reveals their hand, then you choose a nonland card from it for each card discarded this way. That player discards those cards.');
  const HILL = card('Test Hill', 'Land', '{T}: Add {C}.');
  const game = (): GameState => scenario([], { defs: [RITES, BEAR, OGRE, CHARM, HILL], p1: { hand: ['Test Rites', 'Test Bear', 'Test Charm', 'Test Hill'] }, p2: { hand: ['Test Ogre', 'Test Hill', 'Test Bear'] } });
  const yard = (s: GameState, p: string): string[] => names(s, s.zones.graveyard[p]!).filter((n) => n !== 'Test Rites').sort();
  /** You discard `mine` cards (the first offered) and then take the first cards offered from the opponent's hand. */
  const cast = (mine: number): { s: GameState; second?: { min: number; max: number; kinds: string[] } } => {
    const s0 = game();
    let second: { min: number; max: number; kinds: string[] } | undefined;
    let asks = 0;
    let s = answer(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Rites', 'hand', 'p1') }), { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' } as TargetChoice] });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') {
        const d = p as unknown as { options: ObjectId[]; min: number; max: number };
        expect(p.player).toBe('p1');
        if (asks++ === 0) s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, mine) });
        else {
          second = { min: d.min, max: d.max, kinds: d.options.map((id) => s.objects[id]!.defId).sort() };
          s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.max) });
        }
      } else s = settle(s);
    }
    return { s, ...(second ? { second } : {}) };
  };
  it('is full', () => expect(full(RITES)).toBe(true));
  it('discarding one card: you choose exactly one NONLAND card of the revealed hand and that player discards it', () => {
    const { s, second } = cast(1);
    expect(yard(s, 'p1').length).toBe(1);
    expect(second).toEqual({ min: 1, max: 1, kinds: ['Test Bear', 'Test Ogre'] });
    expect(yard(s, 'p2').length).toBe(1);
    expect(hand(s, 'p2')).toContain('Test Hill');
    expect(hand(s, 'p2').length).toBe(2);
  });
  it('discarding three cards against two nonland cards: both are discarded, the land stays', () => {
    const { s } = cast(3);
    expect(yard(s, 'p1').length).toBe(3);
    expect(yard(s, 'p2')).toEqual(['Test Bear', 'Test Ogre']);
    expect(hand(s, 'p2')).toEqual(['Test Hill']);
  });
  it('discarding nothing: the hand is revealed and nothing is discarded', () => {
    const { s } = cast(0);
    expect(yard(s, 'p1')).toEqual([]);
    expect(yard(s, 'p2')).toEqual([]);
    expect(hand(s, 'p2').length).toBe(3);
  });
});
