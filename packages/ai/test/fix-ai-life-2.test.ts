/**
 * The bot's life against its own permanents' payments and blind reveals (CR 119.4, 118.12, 104.3b):
 *  - "pay 4 life or put the card on top of your library" (Sylvan Library): the life only for a card worth more than that life, never for a basic land
 *    at 20 life (the card comes back next turn anyway);
 *  - "reveal the top card ..., you lose life equal to its mana value" (Dark Confidant): an unknown card is not counted as a 1-mana card, so the bot does
 *    not cast it at 2 life.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scenario } from '../../engine/test/m3/scenario';
import { applyAction, compileCard, viewFor, type GameState } from '@openmtg/engine';
import { chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

/** Both seats answer with the bot until turn `last` ends or the game does. */
function play(s: GameState, last: number): GameState {
  for (let n = 0; n < 300 && !s.result && s.pending && s.turn.number <= last; n++) {
    const v = viewFor(s, s.pending.player);
    const r = applyAction(s, chooseAction(v, v.pending!, 'k' + n));
    if (r.error) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

describe('the bot weighs the life its own permanents ask for', () => {
  it('Sylvan Library at 20 life drawing two Plains: no life paid for them (CR 118.12)', () => {
    const s = play(scenario(['Forest'], { defs: [indexCard('Sylvan Library')], p1: { battlefield: ['Sylvan Library', 'Forest'] } }), 3);
    expect(s.players[0]!.life).toBe(20);
  }, 60000);

  it('Sylvan Library at 20 life drawing Hill Giants: pays 4 life for one of them at least', () => {
    const s = play(scenario(['Forest', 'Hill Giant'], { defs: [indexCard('Sylvan Library')], p1: { battlefield: ['Sylvan Library', 'Forest'], library: ['Hill Giant', 'Hill Giant', 'Hill Giant', 'Hill Giant'] } }), 3);
    expect(s.players[0]!.life).toBeLessThan(20);
    expect(s.players[0]!.life).toBeGreaterThan(0);
  }, 60000);

  it('Dark Confidant at 2 life: not cast (CR 119.3, 104.3b)', () => {
    const s0 = scenario(['Swamp', 'Hill Giant'], { defs: [indexCard('Dark Confidant')], p1: { hand: ['Dark Confidant'], battlefield: ['Swamp', 'Swamp'], library: ['Hill Giant'] } });
    s0.players[0]!.life = 2;
    const s = play(s0, 1);
    expect(s.zones.hand['p1']!.map((id) => s.objects[id]!.defId)).toContain('Dark Confidant');
  }, 60000);

  it('Dark Confidant at 5 life: cast', () => {
    const s0 = scenario(['Swamp', 'Hill Giant'], { defs: [indexCard('Dark Confidant')], p1: { hand: ['Dark Confidant'], battlefield: ['Swamp', 'Swamp'] } });
    s0.players[0]!.life = 5;
    const s = play(s0, 1);
    expect(s.zones.battlefield.map((id) => s.objects[id]!.defId)).toContain('Dark Confidant');
  }, 60000);
});
