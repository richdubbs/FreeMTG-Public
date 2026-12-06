/**
 * edh-f-11 (Commander group F, round edh-f-11): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 406.3, 603.7a, 513.1, 400.3   "Target player exiles all cards from their hand face down. At the beginning of the end step of that player's next turn, that player returns
 *                                     those cards to their hand." (Suppress)
 *   CR 115.1, 701.23a, 608.2d, 110.2   "Any number of target players may each search their library for a basic land card, put it onto the battlefield under their control, then
 *                                     shuffle." (Turtle Tracks)
 *   CR 701.20a, 101.4, 110.2, 406.1    "Each player reveals the top five cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles
 *                                     the rest." (Clear the Land)
 *   CR 701.20a, 101.4, 111.1, 608.2c   "Each player may reveal any number of creature cards from their hand. Then each player creates a 2/2 green Bear creature token for each card
 *                                     they revealed this way." (Kamahl's Summons)
 *   CR 115.1, 121.1, 608.2d, 613.1b    "Choose target permanent you control. Draw a card, then another player of your choice may gain control of that permanent." (Stardew Valley)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { activatedAbilities } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';

const names = (s: GameState, ids: readonly ObjectId[]): string[] => ids.map((id) => s.objects[id]!.defId);
const hand = (s: GameState, p: string): string[] => names(s, s.zones.hand[p]!).filter((n) => n !== 'Plains').sort();
const exiled = (s: GameState, owner: string): ObjectId[] => s.zones.exile.filter((id) => s.objects[id]!.owner === owner);
const until = (s0: GameState, done: (s: GameState) => boolean): GameState => {
  let s = s0;
  for (let i = 0; i < 900 && !done(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (s.pending?.kind === 'priority') s = pass(s);
    else s = settle(s);
  }
  return s;
};
const resolve = (s0: GameState): GameState => until(s0, (x) => x.zones.stack.length === 0 && x.pending?.kind === 'priority');

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5'], '{2}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '6'], '{4}');

describe('CR 406.3, 603.7a, 513.1, 400.3: "Target player exiles all cards from their hand face down. At the beginning of the end step of that player\'s next turn, that player returns those cards to their hand."', () => {
  const HUSH = card('Test Hush', 'Sorcery', 'Target player exiles all cards from their hand face down. At the beginning of the end step of that player\'s next turn, that player returns those cards to their hand.');
  const game = (): GameState => scenario([], { defs: [HUSH, BEAR, OGRE], p1: { hand: ['Test Hush', 'Test Bear'] }, p2: { hand: ['Test Bear', 'Test Ogre'] } });
  const cast = (s0: GameState, who: string): GameState => resolve(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Hush', 'hand', 'p1') }), { targets: [{ kind: 'player', id: who } as TargetChoice] }));
  it('is full', () => expect(full(HUSH)).toBe(true));
  it('the opponent\'s whole hand is exiled face down (yours is not); it stays away through their draw and main phases and comes back at the end step of their next turn, with the card they drew kept', () => {
    let s = cast(game(), 'p2');
    expect(hand(s, 'p2')).toEqual([]);
    expect(exiled(s, 'p2').length).toBe(2);
    expect(exiled(s, 'p2').every((id) => s.objects[id]!.faceDown)).toBe(true);
    expect(hand(s, 'p1')).toEqual(['Test Bear']);
    // not at the end step of the turn it was cast in (Alice's)
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'main2' && x.pending?.kind === 'priority');
    expect(exiled(s, 'p2').length).toBe(2);
    expect(hand(s, 'p2')).toEqual([]);
    s = until(s, (x) => x.turn.activePlayer === 'p1' && x.turn.number === 3 && x.turn.step === 'upkeep');
    expect(exiled(s, 'p2')).toEqual([]);
    expect(hand(s, 'p2')).toEqual(['Test Bear', 'Test Ogre']);
  });
  it('cast on yourself during your own turn: your hand comes back at the end step of your NEXT turn, not this one', () => {
    let s = cast(game(), 'p1');
    expect(hand(s, 'p1')).toEqual([]);
    expect(exiled(s, 'p1').length).toBe(1);
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.step === 'upkeep');
    expect(exiled(s, 'p1').length).toBe(1);
    s = until(s, (x) => x.turn.activePlayer === 'p1' && x.turn.number === 3 && x.turn.step === 'main2' && x.pending?.kind === 'priority');
    expect(exiled(s, 'p1').length).toBe(1);
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.turn.number === 4 && x.turn.step === 'upkeep');
    expect(exiled(s, 'p1')).toEqual([]);
    expect(hand(s, 'p1')).toContain('Test Bear');
  });
});

describe('CR 115.1, 701.23a, 608.2d, 110.2: "Any number of target players may each search their library for a basic land card, put it onto the battlefield under their control, then shuffle."', () => {
  const TRACKS = card('Test Tracks', 'Sorcery', 'Any number of target players may each search their library for a basic land card, put it onto the battlefield under their control, then shuffle.');
  const game = (): GameState => scenario([], { defs: [TRACKS, BEAR], p1: { hand: ['Test Tracks'], library: ['Test Bear'] }, p2: { library: ['Test Bear'] } });
  const lands = (s: GameState, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.controller === p).length;
  /** Cast at these players; each asked player answers by `yes`; a search takes the first card offered (only basic land cards may be offered). */
  const cast = (who: string[], yes: Record<string, boolean>): GameState => {
    const s0 = game();
    let s = answer(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Tracks', 'hand', 'p1') }), { kind: 'chooseTargets', targets: who.map((id) => ({ kind: 'player', id }) as TargetChoice) });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: yes[p.player]! });
      else if (p.kind === 'chooseObjects') {
        const options = (p as unknown as { options: ObjectId[] }).options;
        expect(options.every((id) => s.objects[id]!.defId === 'Plains' && s.objects[id]!.owner === p.player)).toBe(true);
        s = answer(s, { kind: 'chooseObjects', ids: [options[0]!] });
      } else s = settle(s);
    }
    return s;
  };
  it('is full', () => expect(full(TRACKS)).toBe(true));
  it('both players targeted, both search: each gets a basic land from their own library under their own control', () => {
    const s = cast(['p1', 'p2'], { p1: true, p2: true });
    expect(lands(s, 'p1')).toBe(1);
    expect(lands(s, 'p2')).toBe(1);
  });
  it('a targeted player may decline; a player who is not targeted is not asked', () => {
    const declined = cast(['p1', 'p2'], { p1: true, p2: false });
    expect(lands(declined, 'p1')).toBe(1);
    expect(lands(declined, 'p2')).toBe(0);
    const onlyBob = cast(['p2'], { p2: true });
    expect(lands(onlyBob, 'p1')).toBe(0);
    expect(lands(onlyBob, 'p2')).toBe(1);
  });
  it('no targets: nothing happens', () => {
    const s = cast([], {});
    expect(lands(s, 'p1')).toBe(0);
    expect(lands(s, 'p2')).toBe(0);
  });
});

describe('CR 701.20a, 101.4, 110.2, 406.1: "Each player reveals the top three cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles the rest."', () => {
  const CLEAR = card('Test Clearing', 'Sorcery', 'Each player reveals the top three cards of their library, puts all land cards revealed this way onto the battlefield tapped, and exiles the rest.');
  const HILL = card('Test Hill', 'Land', '{T}: Add {C}.');
  const game = (): GameState => scenario([], { defs: [CLEAR, BEAR, OGRE, HILL], p1: { hand: ['Test Clearing'], library: ['Test Hill', 'Test Bear', 'Test Hill', 'Test Ogre'] }, p2: { library: ['Test Bear', 'Test Ogre', 'Test Hill', 'Test Hill'] } });
  it('is full', () => expect(full(CLEAR)).toBe(true));
  it('each player\'s lands among their own top three enter tapped under their control, their other revealed cards are exiled, and the fourth card stays', () => {
    const s0 = game();
    const s = resolve(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Clearing', 'hand', 'p1') })));
    const hills = (p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Hill' && s.objects[id]!.controller === p);
    expect(hills('p1').length).toBe(2);
    expect(hills('p2').length).toBe(1);
    expect([...hills('p1'), ...hills('p2')].every((id) => s.objects[id]!.tapped)).toBe(true);
    expect(names(s, exiled(s, 'p1'))).toEqual(['Test Bear']);
    expect(names(s, exiled(s, 'p2')).sort()).toEqual(['Test Bear', 'Test Ogre']);
    expect(s.objects[s.zones.library['p1']![0]!]!.defId).toBe('Test Ogre');
    expect(s.objects[s.zones.library['p2']![0]!]!.defId).toBe('Test Hill');
  });
});

describe('CR 701.20a, 101.4, 111.1, 608.2c: "Each player may reveal any number of creature cards from their hand. Then each player creates a 1/1 white Soldier creature token for each card they revealed this way."', () => {
  const SUMMONS = card('Test Muster', 'Sorcery', 'Each player may reveal any number of creature cards from their hand. Then each player creates a 1/1 white Soldier creature token for each card they revealed this way.');
  const CHARM = card('Test Charm', 'Sorcery', 'Draw a card.');
  const game = (): GameState => scenario([], { defs: [SUMMONS, BEAR, OGRE, CHARM], p1: { hand: ['Test Muster', 'Test Bear', 'Test Ogre', 'Test Charm'] }, p2: { hand: ['Test Bear', 'Test Charm'] } });
  const tokensOf = (s: GameState, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p).length;
  /** Each player reveals `take[player]` of the creature cards offered (only their own creature cards may be offered). */
  const cast = (take: Record<string, number>): GameState => {
    const s0 = game();
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Muster', 'hand', 'p1') });
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseObjects') {
        const options = (p as unknown as { options: ObjectId[] }).options;
        expect(options.every((id) => s.objects[id]!.owner === p.player && ['Test Bear', 'Test Ogre'].includes(s.objects[id]!.defId))).toBe(true);
        s = answer(s, { kind: 'chooseObjects', ids: options.slice(0, take[p.player]!) });
      } else s = settle(s);
    }
    return s;
  };
  it('is full', () => expect(full(SUMMONS)).toBe(true));
  it('each player gets one token for each card they themselves revealed; the cards stay in hand', () => {
    const s = cast({ p1: 2, p2: 1 });
    expect(tokensOf(s, 'p1')).toBe(2);
    expect(tokensOf(s, 'p2')).toBe(1);
    expect(hand(s, 'p1')).toEqual(['Test Bear', 'Test Charm', 'Test Ogre']);
    expect(hand(s, 'p2')).toEqual(['Test Bear', 'Test Charm']);
  });
  it('a player who reveals nothing gets nothing, whatever the other player reveals', () => {
    const s = cast({ p1: 0, p2: 1 });
    expect(tokensOf(s, 'p1')).toBe(0);
    expect(tokensOf(s, 'p2')).toBe(1);
  });
});

describe('CR 115.1, 121.1, 608.2d, 613.1b: "{0}: Choose target permanent you control. Draw a card, then another player of your choice may gain control of that permanent."', () => {
  const VALLEY = card('Test Farm', 'Artifact', '{0}: Choose target permanent you control. Draw a card, then another player of your choice may gain control of that permanent.');
  const game = (): GameState => scenario([], { defs: [VALLEY, BEAR, OGRE], p1: { battlefield: ['Test Farm', 'Test Bear'], library: ['Test Ogre'] }, p2: { battlefield: ['Test Ogre'] } });
  const run = (accept: boolean): { s: GameState; bear: ObjectId; offered: string[] } => {
    const s0 = game();
    const src = find(s0, 'Test Farm', 'battlefield', 'p1');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key });
    const offered: string[] = [];
    for (let i = 0; i < 80 && !(s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending!;
      if (p.kind === 'priority') s = pass(s);
      else if (p.kind === 'chooseTargets') { offered.push(JSON.stringify(p)); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear } as TargetChoice] }); }
      else if (p.kind === 'yesNo') { expect(p.player).toBe('p2'); s = answer(s, { kind: 'yesNo', yes: accept }); }
      else s = settle(s);
    }
    return { s, bear, offered };
  };
  it('is full', () => expect(full(VALLEY)).toBe(true));
  it('only your own permanents may be targeted; you draw; the other player accepts and controls the permanent from then on', () => {
    const { s, bear, offered } = run(true);
    expect(offered[0]).not.toContain(find(s, 'Test Ogre', 'battlefield', 'p2'));
    expect(hand(s, 'p1')).toEqual(['Test Ogre']);
    expect(s.objects[bear]!.controller).toBe('p2');
    const later = until(s, (x) => x.turn.activePlayer === 'p1' && x.turn.number === 3 && x.turn.step === 'upkeep');
    expect(later.objects[bear]!.controller).toBe('p2');
  });
  it('the other player declines: you still draw and keep the permanent', () => {
    const { s, bear } = run(false);
    expect(hand(s, 'p1')).toEqual(['Test Ogre']);
    expect(s.objects[bear]!.controller).toBe('p1');
  });
});
