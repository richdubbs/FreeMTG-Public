/**
 * The keep prompt of "chooses ... of each type, then sacrifices the rest" says what is sacrificed: Global Ruin's land type is a proper noun
 * (CR 205.3i) and only lands are sacrificed; Cataclysm's creature question speaks of creatures (CR 608.2d, 701.21a).
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compileCard, type GameState } from '../../../src/index';
import { act, castAuto, scenario } from '../../m3/scenario';

const lines = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n');
const indexCard = (n: string) => compileCard(JSON.parse(lines.find((l) => l.includes(`"name":"${n}"`))!));
const toFirstChoice = (s: GameState): GameState => {
  while (s.pending?.kind === 'priority' && s.zones.stack.length) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
};

it('Global Ruin names Plains and lands', () => {
  let s = scenario(['Plains', 'Island', 'Grizzly Bears'], { defs: [indexCard('Global Ruin')], p1: { hand: ['Global Ruin'], battlefield: [...Array(8).fill('Plains'), 'Island', 'Grizzly Bears'] } });
  s = toFirstChoice(castAuto(s, 'Global Ruin'));
  expect((s.pending as { prompt: string }).prompt).toBe('Global Ruin: choose a Plains you control to keep (the rest of your lands are sacrificed).');
});

it("Cataclysm's creature question says creatures are sacrificed", () => {
  let s = scenario(['Plains', 'Grizzly Bears'], {
    defs: [indexCard('Cataclysm')], p1: { hand: ['Cataclysm'], battlefield: [...Array(6).fill('Plains'), 'Grizzly Bears', 'Grizzly Bears'] },
  });
  s = toFirstChoice(castAuto(s, 'Cataclysm'));
  expect((s.pending as { prompt: string }).prompt).toBe('Cataclysm: choose a creature you control to keep (your other creatures are sacrificed).');
});
