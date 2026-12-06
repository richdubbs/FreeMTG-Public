/**
 * Commander EDHREC top 30,000, round edh-j-4: the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default
 * compiler. Each group has its negative cases. CR cites are from the Comprehensive Rules text of 2026-09-25 as remembered (unverified).
 *
 *   CR 121.1, 122.1, 120.3, 608.2h   "At the beginning of each opponent's draw step, that player draws an additional card for each growth counter on ~, then ~ deals damage to the player equal to the number of cards they drew this way."
 *   CR 611.3a, 613.4b, 506.3         "As long as ~ isn't attacking, its power and toughness are each equal to the number of Forests you control. As long as ~ is attacking, ... Forests defending player controls."
 */
import { describe, expect, it } from 'vitest';
import { attackDenial, createGame, ENGINE_CAPABILITIES, getChars, hasKeyword, type GameConfig, type GameState } from '../../../src/index';
import { tweak } from '../../m4/helpers';
import { compiledDefs } from '../../fixtures';
import { act, advanceTo, answer, find, legal, life, pass, put, scenario as scn } from '../../m3/scenario';
import { attackWith, card, cast, full, named, pt, resolveAll, settle } from '../cmd3/helpers';

const handSize = (s: GameState, p: string): number => s.zones.hand[p]!.length;

describe('CR 103.6b, 603.7a, 603.7d, 118.12: "You may reveal this card from your opening hand. If you do, when each opponent casts their first spell of the game, counter that spell unless that player pays {1}."', () => {
  const WARD = card('Test Sentinel Ward', 'Creature — Angel', 'You may reveal Test Sentinel Ward from your opening hand. If you do, when each opponent casts their first spell of the game, counter that spell unless that player pays {1}.', ['1', '1']);
  const GAIN = card('Test Free Gain', 'Sorcery', 'You gain 1 life.');
  const open = (players: number, decks?: string[]): GameState => {
    const names = decks ?? ['Test Sentinel Ward', ...Array.from({ length: players - 1 }, () => 'Test Free Gain')];
    const config: GameConfig = {
      seed: 'edhj4-ward',
      players: names.map((deck, i) => ({ name: `P${i + 1}`, deck: Array(40).fill(deck) as string[], stops: { fullControl: true } })),
      defs: [WARD, GAIN, ...compiledDefs(['Plains'])],
      options: { startingPlayer: 'p1', skipMulligans: true, ...(names.length > 2 ? { multiplayer: { variant: 'freeForAll', attack: 'multiple' } as const } : {}) },
    };
    return createGame(config);
  };
  const reveal = (s: GameState, yes: boolean): GameState => {
    let t = s;
    while (t.pending?.kind === 'chooseObjects' && (t.pending as { rules?: string[] }).rules?.includes('CR 103.6b')) {
      const p = t.pending as { player: string; options: string[] };
      t = answer(t, { kind: 'chooseObjects', ids: yes && p.player === 'p1' ? [p.options[0]!] : [] });
    }
    return t;
  };
  const toMain = (s0: GameState, turn: number): GameState => {
    let s = s0;
    for (let guard = 0; !(s.turn.number === turn && s.turn.step === 'main1') && guard < 200; guard++) s = s.pending?.kind === 'priority' ? pass(s) : settle(s);
    return s;
  };
  const gain = (s: GameState, p: string): GameState => {
    let t = act(s, { type: 'cast', player: p, card: find(s, 'Test Free Gain', 'hand', p) });
    for (let guard = 0; guard < 30 && (t.pending?.kind !== 'priority' || t.zones.stack.length > 0); guard++) t = t.pending?.kind === 'priority' ? pass(t) : settle(t);
    return t;
  };
  const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
  it('is full, and the engine runs it', () => {
    expect(full(WARD)).toBe(true);
    expect(ENGINE_CAPABILITIES.has('feature:pregame.reveal.delayed')).toBe(true);
  });
  it('revealed: the opponent\'s first spell is countered (they cannot pay), the second is not', () => {
    const s0 = toMain(reveal(open(2), true), 2);
    expect(s0.turn.activePlayer).toBe('p2');
    const first = gain(s0, 'p2');
    expect(lifeOf(first, 'p2')).toBe(20); // countered
    const second = gain(first, 'p2');
    expect(lifeOf(second, 'p2')).toBe(21); // the trigger is gone: one first spell only
  });
  it('negative: not revealed, the first spell resolves', () => {
    const s0 = toMain(reveal(open(2), false), 2);
    expect(lifeOf(gain(s0, 'p2'), 'p2')).toBe(21);
  });
  it('negative: the revealer\'s own first spell is not countered, and does not use up the opponent\'s', () => {
    let s = toMain(reveal(open(2, ['Test Free Gain', 'Test Free Gain']), false), 1);
    expect(lifeOf(gain(s, 'p1'), 'p1')).toBe(21);
    s = toMain(reveal(open(2, ['Test Sentinel Ward', 'Test Free Gain']), true), 1);
    s = toMain(s, 2);
    expect(lifeOf(gain(s, 'p2'), 'p2')).toBe(20);
  });
  it('each opponent has a first spell of their own: with three players both are countered once', () => {
    let s = toMain(reveal(open(3), true), 2);
    s = gain(s, 'p2');
    expect(lifeOf(s, 'p2')).toBe(20);
    s = toMain(s, 3);
    expect(s.turn.activePlayer).toBe('p3');
    s = gain(s, 'p3');
    expect(lifeOf(s, 'p3')).toBe(20); // p3's first spell is countered although p2's already was
    expect(lifeOf(gain(s, 'p3'), 'p3')).toBe(21);
  });
});
