/**
 * Log lines that print an ability's text write the card's name for "~" (CR 201.5): the state-trigger line (Dark Depths) as the ordinary
 * trigger line does.
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import { pass, scenario } from '../../m3/scenario';
import { withOwnName } from '../../../src/util/own-name';

const indexCard = (n: string) =>
  compileCard(JSON.parse(readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').find((l) => l.includes(`"name":"${n}"`))!));

it('the state-trigger log line names Dark Depths (CR 201.5, 603.8)', () => {
  const s = pass(scenario([], { defs: [indexCard('Dark Depths')], p1: { battlefield: [{ name: 'Dark Depths', counters: { ice: 0 } }] } }));
  const line = s.log.find((l) => /state trigger/.test(l.text))?.text;
  expect(line).toMatch(/^Dark Depths triggers \(state trigger\): When Dark Depths has no ice counters on it/);
  expect(line).not.toMatch(/~/);
});

it('withOwnName writes every "~" as the name and leaves text without a name alone', () => {
  expect(withOwnName('Sacrifice ~: ~ deals 1 damage.', 'Bomb')).toBe('Sacrifice Bomb: Bomb deals 1 damage.');
  expect(withOwnName('~ x', undefined)).toBe('~ x');
});
