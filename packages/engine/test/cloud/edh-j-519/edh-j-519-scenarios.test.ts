/**
 * edh-j-519 (replacement round of group B/D): an Aura with "Enchanted creature gets -X/-Y. If that creature is attacking, X is the number of snow lands defending player controls. Otherwise,
 * X is the number of snow lands its controller controls. Y is equal to X or to enchanted creature's toughness minus 1, whichever is smaller." played through the engine with synthetic cards
 * compiled by the game's default compiler (invented names, design 6.10), in four-player games. CR cites are from memory (unverified).
 *
 *   CR 613.4c, 107.3   -X/-Y with X a count and Y the lesser of X and toughness minus 1
 *   CR 506.2, 508.1b   the defending player of an attacking creature is the player it attacks
 *   CR 303.4, 109.4    "its controller" is the controller of the enchanted creature, not of the Aura
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, find, mpScenario, passUntil } from '../../m12/rules/helpers';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: '{0}', oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);

const BLIND = card('Test Snowblind', 'Enchantment — Aura', "Enchant creature\nEnchanted creature gets -X/-Y. If that creature is attacking, X is the number of snow lands defending player controls. Otherwise, X is the number of snow lands its controller controls. Y is equal to X or to enchanted creature's toughness minus 1, whichever is smaller.");
const BEAR = card('Test Bear', 'Creature — Bear', '', ['4', '5']);
const MOUSE = card('Test Mouse', 'Creature — Mouse', '', ['4', '2']);
const SNOW = card('Test Snow Forest', 'Basic Snow Land — Forest', '');
const FOREST = card('Test Plain Forest', 'Basic Land — Forest', '');
const DEFS = [BLIND, BEAR, MOUSE, SNOW, FOREST];

describe('the synthetic card is automated', () => {
  it('plays fully', () => expect(BLIND.automation.level, JSON.stringify(BLIND.automation)).toBe('full'));
});

const pt = (s: GameState, id: string): [number, number] => { const c = getChars(s, id); return [Number(c.power), Number(c.toughness)]; };
/** p2's turn 1: p2 controls the enchanted creature (and 1 snow land + 1 ordinary land); p3 controls 2 snow lands; p4 controls 3 snow lands; p1 (the Aura's controller) controls 4 snow lands. */
function game(creature: string): GameState {
  return mpScenario({
    defs: DEFS, options: { startingPlayer: 'p2' },
    zones: {
      p1: { battlefield: ['Test Snowblind', 'Test Snow Forest', 'Test Snow Forest', 'Test Snow Forest', 'Test Snow Forest'] },
      p2: { battlefield: [creature, 'Test Snow Forest', 'Test Plain Forest'] },
      p3: { battlefield: ['Test Snow Forest', 'Test Snow Forest', 'Test Plain Forest'] },
      p4: { battlefield: ['Test Snow Forest', 'Test Snow Forest', 'Test Snow Forest'] },
    },
    setup: (x) => { x.objects[find(x, 'Test Snowblind', 'battlefield', 'p1')]!.attachedTo = find(x, creature, 'battlefield', 'p2'); },
  });
}
function attack(s0: GameState, defender: PlayerId): GameState {
  const s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers' && x.pending.player === 'p2', 'the attack');
  return answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, s.defs[s.objects[Object.keys(s.objects).find((id) => s.objects[id]!.attachedTo === undefined && s.zones.battlefield.includes(id) && s.objects[id]!.controller === 'p2' && /Test (Bear|Mouse)/.test(s.defs[s.objects[id]!.defId]!.name))!]!.defId]!.name, 'battlefield', 'p2'), defender }] });
}

describe('CR 613.4c, 303.4, 109.4: not attacking, X is the snow lands the enchanted creature\'s controller controls (not the Aura\'s controller)', () => {
  it('a 4/5 with p2 controlling one snow land is 3/4 (p1, the Aura\'s controller, has four: they are not counted)', () => {
    const s = game('Test Bear');
    expect(pt(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toEqual([3, 4]);
  });
});

describe('CR 506.2, 508.1b: attacking, X is the snow lands the defending player controls', () => {
  it('attacking p3 (two snow lands, one ordinary land): the 4/5 is 2/3', () => {
    const s = attack(game('Test Bear'), 'p3');
    expect(pt(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toEqual([2, 3]);
  });
  it('attacking p4 (three snow lands): the 4/5 is 1/2', () => {
    const s = attack(game('Test Bear'), 'p4');
    expect(pt(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toEqual([1, 2]);
  });
  it('attacking p1 (four snow lands, the Aura\'s controller): X is 4, so the 4/5 is 0/1', () => {
    const s = attack(game('Test Bear'), 'p1');
    expect(pt(s, find(s, 'Test Bear', 'battlefield', 'p2'))).toEqual([0, 1]);
  });
});

describe('CR 107.3: Y is the lesser of X and the enchanted creature\'s toughness minus 1, so the toughness is never reduced below 1 by it', () => {
  it('a 4/2 attacking p4 (X = 3): -3/-1, so it is 1/1', () => {
    const s = attack(game('Test Mouse'), 'p4');
    expect(pt(s, find(s, 'Test Mouse', 'battlefield', 'p2'))).toEqual([1, 1]);
  });
  it('a 4/2 not attacking (X = 1): -1/-1, so it is 3/1', () => {
    const s = game('Test Mouse');
    expect(pt(s, find(s, 'Test Mouse', 'battlefield', 'p2'))).toEqual([3, 1]);
  });
});

describe('CR 107.1b: a negative Y counts as 0, so Snowblind never raises the toughness of a creature that is already at 0 or less', () => {
  it('a 4/2 with two -1/-1 counters (toughness 0 before Snowblind): still 0 or less (it dies), not raised to 1', () => {
    const s = game('Test Mouse');
    const id = find(s, 'Test Mouse', 'battlefield', 'p2');
    s.objects[id]!.counters['-1/-1'] = 2;
    expect(pt(s, id)[1]).toBeLessThanOrEqual(0);
  });
});
