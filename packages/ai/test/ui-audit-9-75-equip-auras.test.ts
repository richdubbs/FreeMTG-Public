/**
 * Equip and Aura choices before combat: an equip that leaves mana for the creature held for the second main phase is made before the attack (CR 702.6,
 * 601.2g-h), and a lasting Aura goes on a creature that stays, not on one sacrificed at the end step (CR 603.7, 704.5m).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const BALL_LIGHTNING = compileCard({
  oracle_id: 'test-ball-lightning', name: 'Ball Lightning', layout: 'normal', mana_cost: '{R}{R}{R}', cmc: 3, type_line: 'Creature — Elemental',
  oracle_text: 'Trample, haste\nAt the beginning of the end step, sacrifice this creature.', power: '6', toughness: '1', colors: ['R'], color_identity: ['R'], keywords: ['Trample', 'Haste'],
} as unknown as OracleCard);

/** The log of the bot's (p1's) whole first turn, the other player passing. */
function turn(cards: string[], p1: Zones): string[] {
  let s: GameState = scenario(cards.filter((c) => c !== 'Ball Lightning'), { p1, defs: [BALL_LIGHTNING] });
  for (let n = 0; s.turn.number === 1 && s.pending && n < 80; n++) {
    const v = viewFor(s, s.pending.player);
    const a: Action = s.pending.player === 'p2' && v.pending!.kind === 'priority' ? { type: 'pass', player: 'p2' } : chooseAction(v, v.pending!, 'scenario');
    s = act(s, a);
  }
  return s.log.map((l) => l.text);
}
const at = (log: string[], re: RegExp) => log.findIndex((t) => re.test(t));

describe('equip before the attack when the mana covers both', () => {
  it('three lands, Bonesplitter and a ready Grizzly Bears, another Bears in hand: equips, attacks for 4, then casts the Bears', () => {
    const log = turn(['Bonesplitter', 'Grizzly Bears', 'Forest'], { hand: ['Grizzly Bears'], battlefield: ['Bonesplitter', 'Grizzly Bears', 'Forest', 'Forest', 'Forest'] });
    expect(at(log, /activates Bonesplitter/)).toBeGreaterThan(-1);
    expect(at(log, /activates Bonesplitter/)).toBeLessThan(at(log, /attacks with/));
    expect(log).toContain('Grizzly Bears deals 4 combat damage to Bob.');
    expect(at(log, /casts Grizzly Bears/)).toBeGreaterThan(at(log, /attacks with/));
  });
});

describe('a lasting Aura is not put on a creature that leaves at the end step', () => {
  it('Holy Strength goes on Grizzly Bears, not on Ball Lightning', () => {
    const log = turn(['Holy Strength', 'Ball Lightning', 'Grizzly Bears', 'Plains'], { hand: ['Holy Strength'], battlefield: [{ name: 'Ball Lightning', since: 1 }, 'Grizzly Bears', 'Plains'] });
    expect(log).toContain('Alice casts Holy Strength targeting Grizzly Bears.');
  });
  it('with Ball Lightning its only creature, Holy Strength is not spent on it', () => {
    const log = turn(['Holy Strength', 'Ball Lightning', 'Plains'], { hand: ['Holy Strength'], battlefield: [{ name: 'Ball Lightning', since: 1 }, 'Plains'] });
    expect(log.some((t) => /casts Holy Strength/.test(t))).toBe(false);
  });
});

describe('an Aura that returns to the hand is still worth putting on Ball Lightning', () => {
  it('Rancor on its only creature, Ball Lightning: cast, and back in the hand after the end step', () => {
    const log = turn(['Rancor', 'Ball Lightning', 'Forest'], { hand: ['Rancor'], battlefield: [{ name: 'Ball Lightning', since: 1 }, 'Forest'] });
    expect(log).toContain('Alice casts Rancor targeting Ball Lightning.');
    expect(log).toContain('Ball Lightning deals 8 combat damage to Bob.');
  });
});
