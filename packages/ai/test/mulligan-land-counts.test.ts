/**
 * The bot's keep-or-mulligan choice by land count (CR 103.5): a seven with 0-1 or 6-7 lands is sent back, a seven with 2-5 lands and a spell it can cast
 * is kept, and the card it puts on the bottom of a land-heavy hand after a mulligan is a land.
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Decision, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';
import { gameConfig, RG_STOMPY } from './decks';

function game(): GameState {
  const cfg = gameConfig('ai-mulligan-lands', RG_STOMPY, RG_STOMPY);
  return createGame({ ...cfg, options: { ...cfg.options, startingPlayer: 'p1' } });
}

function setHand(s: GameState, names: readonly string[]): string[] {
  const hand = s.zones.hand.p1!;
  const lib = s.zones.library.p1!;
  lib.push(...hand.splice(0));
  for (const n of names) {
    const i = lib.findIndex((id) => s.objects[id]!.defId === n);
    expect(i).toBeGreaterThanOrEqual(0);
    hand.push(lib.splice(i, 1)[0]!);
  }
  for (const id of lib) s.objects[id]!.zone = 'library';
  for (const id of hand) s.objects[id]!.zone = 'hand';
  return [...hand];
}

function keeps(cards: readonly string[]): boolean {
  const s = game();
  setHand(s, cards);
  const d = { id: 'd', player: 'p1', kind: 'mulligan', prompt: 'Keep this 7-card hand or take a mulligan?', handSize: 6, mulligans: 0, rules: ['CR 103.5'] } as Decision;
  return (chooseAction(viewFor(s, 'p1'), d, 'seed') as { answer: { keep: boolean } }).answer.keep;
}

const SPELLS = ['Grizzly Bears', 'Llanowar Elves', 'Hill Giant', 'Lightning Bolt', 'Shock', 'Giant Growth', 'Flametongue Kavu'];
const LANDS = ['Mountain', 'Forest', 'Mountain', 'Forest', 'Mountain', 'Forest', 'Mountain'];
const hand = (lands: number): string[] => [...LANDS.slice(0, lands), ...SPELLS.slice(0, 7 - lands)];

describe('CR 103.5: keep or mulligan a seven-card hand by its lands', () => {
  it.each([0, 1, 6, 7])('%i lands: mulligan', (n) => expect(keeps(hand(n))).toBe(false));
  it.each([2, 3, 4, 5])('%i lands: keep', (n) => expect(keeps(hand(n))).toBe(true));
  it('two lands and only six-drops: mulligan (nothing to cast soon)', () => {
    expect(keeps(['Mountain', 'Forest', 'Craw Wurm', 'Craw Wurm', 'Colossal Dreadmaw', 'Lava Axe', 'Flametongue Kavu'])).toBe(false);
  });
});

describe('CR 103.5: the card put on the bottom of a land-heavy new hand', () => {
  it('five lands and two spells, one to the bottom: a land goes', () => {
    const s = game();
    const ids = setHand(s, hand(5));
    const d = { id: 'd', player: 'p1', kind: 'chooseObjects', prompt: 'Put 1 card from your hand on the bottom of your library (in order: first chosen goes on the bottom first).', options: ids, min: 1, max: 1, ordered: true, rules: ['CR 103.5'] } as Decision;
    const a = chooseAction(viewFor(s, 'p1'), d, 'seed') as { answer: { ids: string[] } };
    expect(s.objects[a.answer.ids[0]!]!.defId).toMatch(/^(Mountain|Forest)$/);
  });
});
