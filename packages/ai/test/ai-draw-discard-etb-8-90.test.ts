/**
 * Creatures whose enter trigger draws and discards (Overlord of the Floodpits, Fear of Missing Out, Tersa Lightshatter; CR 121.1, 701.9a) or makes the
 * bot sacrifice a creature (Spined Fluke, CR 701.21a): the discards its own draws make up for are no loss, and a creature given up is weighed against
 * the one that enters. Still kept: a loot that discards more than it draws, a rummage that would throw away a needed land, a sacrifice of a better
 * creature, an enter life loss the bot can't afford.
 */
import { describe, expect, it } from 'vitest';
import { scenario } from '../../engine/test/m3/scenario';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { readFileSync } from 'node:fs';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
function sc(names: string[], opts: Opts = {}): GameState {
  const index = [...new Set(names.filter((n) => !FIXTURE.has(n)))].map(indexCard);
  return scenario([...new Set(names.filter((n) => FIXTURE.has(n)))], { ...opts, defs: [...index, ...(opts?.defs ?? [])] });
}

/** p1 = the bot; p2 only passes and never attacks. Until turn 2 begins. */
function play(s: GameState): GameState {
  for (let n = 0; n < 600 && !s.result && s.pending && s.turn.number < 2; n++) {
    const d = s.pending;
    const v = viewFor(s, d.player);
    const a = d.player === 'p1' ? chooseAction(v, v.pending!, 'k' + n)
      : d.kind === 'declareAttackers' ? { type: 'answer', player: 'p2', decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } }
      : d.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'k' + n);
    const r = applyAction(s, a as never);
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

/** Whether the bot casts `card` on its first turn with `lands` of `land` in play, `hand` beside it and `board` creatures of its own. */
function casts(card: string, land: string, lands: number, hand: string[], board: string[] = [], life?: number): boolean {
  const bf = [...Array(lands).fill(land), ...board];
  let s = sc([card, land, 'Plains', ...hand, ...board], { p1: { hand: [card, ...hand], battlefield: bf, library: Array(10).fill(land) }, p2: { battlefield: ['Plains'] }, ...(life !== undefined ? { life } : {}) });
  s = play(s);
  return s.log.some((l) => l.text.includes('casts ' + card));
}

describe('enter triggers that draw and discard: the draws make up for the discards', () => {
  it('Overlord of the Floodpits (draw two, then discard a card) with two creatures in hand: cast', () => {
    expect(casts('Overlord of the Floodpits', 'Island', 5, ['Grizzly Bears', 'Hill Giant'])).toBe(true);
  }, 60000);
  it('Bellowing Crier (draw a card, then discard a card): cast', () => {
    expect(casts('Bellowing Crier', 'Island', 2, ['Grizzly Bears', 'Hill Giant'])).toBe(true);
  }, 60000);
  it('Fear of Missing Out (discard a card, then draw a card) with a creature and a land in hand: cast', () => {
    expect(casts('Fear of Missing Out', 'Mountain', 2, ['Grizzly Bears', 'Mountain'])).toBe(true);
  }, 60000);
  it('Tersa Lightshatter (discard up to two, then draw that many): cast', () => {
    expect(casts('Tersa Lightshatter', 'Mountain', 3, ['Grizzly Bears', 'Mountain'])).toBe(true);
  }, 60000);
  it('Champion of Wits ("you may draw ... If you do, discard two cards"): cast, the discard comes only with its own choice', () => {
    expect(casts('Champion of Wits', 'Island', 3, ['Grizzly Bears', 'Hill Giant'])).toBe(true);
  }, 60000);
  it('Fear of Missing Out with one land in play and only lands in hand: kept (it would discard a land it needs)', () => {
    expect(casts('Fear of Missing Out', 'Mountain', 1, ['Mountain', 'Mountain'])).toBe(false);
  }, 60000);
  it('Bazaar Trademage (draw two, then discard three) with two good cards in hand: kept (a card short)', () => {
    expect(casts('Bazaar Trademage', 'Island', 3, ['Grizzly Bears', 'Hill Giant'])).toBe(false);
  }, 60000);
});

describe('"When this creature enters, sacrifice a creature": the creature given up against the one that enters', () => {
  it('Spined Fluke (5/1) with a Llanowar Elves to give up: cast', () => {
    expect(casts('Spined Fluke', 'Swamp', 3, ['Grizzly Bears'], ['Llanowar Elves'])).toBe(true);
  }, 60000);
  it('Spined Fluke with no other creature: kept (it would sacrifice itself)', () => {
    expect(casts('Spined Fluke', 'Swamp', 3, ['Grizzly Bears'])).toBe(false);
  }, 60000);
  it('Spined Fluke with only a Serra Angel: kept', () => {
    expect(casts('Spined Fluke', 'Swamp', 3, ['Grizzly Bears'], ['Serra Angel'])).toBe(false);
  }, 60000);
  it('Accursed Centaur (2/2) for a Llanowar Elves: kept (no gain worth a card)', () => {
    expect(casts('Accursed Centaur', 'Swamp', 1, ['Grizzly Bears'], ['Llanowar Elves'])).toBe(false);
  }, 60000);
});

describe('enter life loss', () => {
  it('Serpent Warrior ("you lose 3 life") at 20 life: cast; at 3 life: kept', () => {
    expect(casts('Serpent Warrior', 'Swamp', 3, ['Grizzly Bears'])).toBe(true);
    expect(casts('Serpent Warrior', 'Swamp', 3, ['Grizzly Bears'], [], 3)).toBe(false);
  }, 60000);
});
