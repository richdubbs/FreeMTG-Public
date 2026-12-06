/**
 * The computer does not cast a 0/0 "you may have it enter as a copy of a creature" card when no creature is on the battlefield: it would enter as itself
 * and die at once (Phantasmal Image, Clone; CR 707.5, 614.12a, 704.5f). With a creature to copy it still casts it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
function sc(names: string[], opts: Parameters<typeof scenario>[1]): GameState {
  return scenario(names.filter((n) => FIXTURE.has(n)), { ...opts, defs: names.filter((n) => !FIXTURE.has(n)).map(indexCard) });
}
/** p1 is the computer; p2 only passes. Plays out turn 1. */
function turn1(s: GameState): GameState {
  for (let n = 0; n < 200 && !s.result && s.turn.number <= 1; n++) {
    const d = s.pending!; const v = viewFor(s, d.player);
    s = applyAction(s, d.player === 'p1' || d.kind !== 'priority' ? chooseAction(v, v.pending!, 'k') : { type: 'pass', player: d.player }).state;
  }
  return s;
}
const castLine = (s: GameState, name: string): boolean => s.log.some((l) => l.text === `Alice casts ${name}.` || new RegExp(`casts ${name}\\b`).test(l.text));

describe('a copy creature with nothing to copy', () => {
  for (const name of ['Phantasmal Image', 'Clone']) {
    it(`${name} is not cast onto an empty battlefield`, () => {
      const s = turn1(sc(['Island', name], { p1: { hand: [name], battlefield: Array(4).fill('Island') } }));
      expect(castLine(s, name)).toBe(false);
    });
  }
  it('Phantasmal Image is cast when the opponent has a creature, and copies it', () => {
    const s = turn1(sc(['Island', 'Phantasmal Image', 'Serra Angel'], { p1: { hand: ['Phantasmal Image'], battlefield: Array(4).fill('Island') }, p2: { battlefield: ['Serra Angel'] } }));
    expect(castLine(s, 'Phantasmal Image')).toBe(true);
    expect(s.log.some((l) => l.text === 'Phantasmal Image enters as a copy of Serra Angel.')).toBe(true);
  });
});
