/**
 * The bot's opening-hand choices (CR 103.5): which cards go to the bottom after a mulligan (not the only land of a color its spells need), how picky it is
 * by the size of the hand it would keep (a free first mulligan, CR 103.5c / 903.12g, leaves it as picky), and Serum Powder's exile instead of a mulligan.
 */
import { describe, expect, it } from 'vitest';
import { createGame, viewFor, type Decision, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';
import { gameConfig, RG_STOMPY, type DeckList } from './decks';

const DECK: DeckList = [...RG_STOMPY, ['Serum Powder', 2]];

function game(): GameState {
  const cfg = gameConfig('ai-mulligan', DECK, RG_STOMPY);
  return createGame({ ...cfg, options: { ...cfg.options, startingPlayer: 'p1' } });
}

/** Replaces p1's hand with cards of these names from its library. */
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

const names = (s: GameState, ids: readonly string[]): string[] => ids.map((id) => s.objects[id]!.defId);

function bottom(names: readonly string[], n: number): { s: GameState; ids: string[] } {
  const s = game();
  const hand = setHand(s, names);
  const d = { id: 'd', player: 'p1', kind: 'chooseObjects', prompt: `Put ${n} cards from your hand on the bottom of your library (in order: first chosen goes on the bottom first).`, options: hand, min: n, max: n, ordered: true, rules: ['CR 103.5'] } as Decision;
  const a = chooseAction(viewFor(s, 'p1'), d, 'seed') as { answer: { ids: string[] } };
  return { s, ids: a.answer.ids };
}

function keeps(cards: readonly string[], mulligans: number, free = false): boolean {
  const s = game();
  setHand(s, cards);
  const prompt = `Keep this ${cards.length}-card hand or take a mulligan?`;
  const d = { id: 'd', player: 'p1', kind: 'mulligan', prompt, handSize: free ? cards.length : cards.length - 1, mulligans, rules: ['CR 103.5'] } as Decision;
  return (chooseAction(viewFor(s, 'p1'), d, 'seed') as { answer: { keep: boolean } }).answer.keep;
}

describe('CR 103.5: the cards the bot puts on the bottom after a mulligan', () => {
  it('keeps its only Forest when its spells are green', () => {
    const { s, ids } = bottom(['Forest', 'Mountain', 'Mountain', 'Mountain', 'Grizzly Bears', 'Llanowar Elves', 'Giant Growth'], 3);
    expect(names(s, ids)).not.toContain('Forest');
    expect(names(s, ids)).toContain('Mountain');
  });
  it('keeps its two lands when the rest are spells', () => {
    const { s, ids } = bottom(['Mountain', 'Forest', 'Lightning Bolt', 'Shock', 'Hill Giant', 'Craw Wurm', 'Colossal Dreadmaw'], 2);
    expect(names(s, ids).filter((n) => n === 'Mountain' || n === 'Forest')).toEqual([]);
  });
});

describe('CR 103.5: keep or mulligan by the size of the hand kept', () => {
  it('keeps a good seven and a playable six', () => {
    expect(keeps(['Forest', 'Mountain', 'Forest', 'Grizzly Bears', 'Hill Giant', 'Shock', 'Lightning Bolt'], 0)).toBe(true);
    expect(keeps(['Forest', 'Mountain', 'Grizzly Bears', 'Hill Giant', 'Shock', 'Lightning Bolt'], 1)).toBe(true);
  });
  it('takes a mulligan with a seven of no lands or all lands, also after a free first mulligan', () => {
    const noLands = ['Grizzly Bears', 'Hill Giant', 'Shock', 'Lightning Bolt', 'Craw Wurm', 'Rancor', 'Giant Growth'];
    expect(keeps(noLands, 0, true)).toBe(false);
    expect(keeps(noLands, 1, false)).toBe(false); // the free one taken: still seven cards
  });
  it('takes a mulligan with a six of no lands or all lands after a free mulligan and one more', () => {
    expect(keeps(['Grizzly Bears', 'Hill Giant', 'Shock', 'Lightning Bolt', 'Craw Wurm', 'Rancor'], 2)).toBe(false);
    expect(keeps(['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'], 2)).toBe(false);
  });
  it('takes a mulligan to four with a five of no lands, keeps a five with a land and any four', () => {
    expect(keeps(['Grizzly Bears', 'Hill Giant', 'Shock', 'Lightning Bolt', 'Craw Wurm'], 2)).toBe(false);
    expect(keeps(['Mountain', 'Hill Giant', 'Shock', 'Lightning Bolt', 'Craw Wurm'], 2)).toBe(true);
    expect(keeps(['Hill Giant', 'Shock', 'Lightning Bolt', 'Craw Wurm'], 3)).toBe(true);
  });
});

describe('CR 103.5: Serum Powder', () => {
  const ask = (cards: readonly string[]): boolean => {
    const s = game();
    setHand(s, cards);
    const d = { id: 'd', player: 'p1', kind: 'yesNo', prompt: 'Exile all the cards from your hand and draw that many cards (Serum Powder)?', rules: ['CR 103.5'] } as Decision;
    return (chooseAction(viewFor(s, 'p1'), d, 'seed') as { answer: { yes: boolean } }).answer.yes;
  };
  it('exiles a hand of no lands instead of taking a mulligan', () => {
    expect(ask(['Serum Powder', 'Grizzly Bears', 'Hill Giant', 'Shock', 'Lightning Bolt', 'Craw Wurm', 'Rancor'])).toBe(true);
  });
  it('keeps a good hand', () => {
    expect(ask(['Serum Powder', 'Forest', 'Mountain', 'Forest', 'Grizzly Bears', 'Hill Giant', 'Shock'])).toBe(false);
  });
});
