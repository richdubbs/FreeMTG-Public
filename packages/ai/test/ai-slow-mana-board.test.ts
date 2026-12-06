/**
 * A computer's decision on a large board must take about a second, not a minute. To plan a payment with a triggered mana ability in play, the engine
 * activates each mana source on a copy of the whole game (CR 605.1b, 605.4a). (1) Only a triggered ability that adds mana is such an ability: one that
 * deals damage when a mana ability is activated (Avalanche of Sector 7) must cause no copies. (2) With a real one (Wild Growth), the bot reads its view's
 * mana once for the whole decision, not once for every play it scores. Copies are counted instead of time, so the test does not depend on the machine.
 */
import { describe, expect, it, vi } from 'vitest';
import { compileCard, manaSources, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { put, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const copies = vi.hoisted(() => ({ n: 0 }));
vi.mock('../../engine/src/util/clone', async (original) => {
  const real = await original<typeof import('../../engine/src/util/clone')>();
  return { ...real, cloneState: (s: GameState) => { copies.n++; return real.cloneState(s); } };
});

const card = (name: string, mana_cost: string, type_line: string, oracle_text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost, type_line, oracle_text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);

const WATCHER = card('Test Watcher', '{2}{R}', 'Creature — Human Rebel', 'Whenever an opponent activates an ability of an artifact they control, Test Watcher deals 1 damage to that player.', ['3', '3']);
const GROWTH = card('Wild Growth', '{G}', 'Enchantment — Aura', 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.');
const ROCK = card('Test Rock', '{2}', 'Artifact', '{T}: Add {R}.');
const HAND = [
  card('Test Bear', '{1}{G}', 'Creature — Bear', '', ['2', '2']),
  card('Test Brute', '{3}{R}', 'Creature — Ogre', '', ['4', '3']),
  card('Test Giant', '{4}{G}{G}', 'Creature — Giant', '', ['6', '6']),
  card('Test Insight', '{2}{G}{G}', 'Sorcery', 'Draw three cards.'),
  card('Test Search', '{1}{G}', 'Sorcery', 'Search your library for a Forest card, put that card onto the battlefield, then shuffle.'),
  card('Test Boots', '{2}', 'Artifact — Equipment', 'Equipped creature has haste.\nEquip {1}'),
];

/** p1 to act in its first main phase: lands, a mana rock and a hand of spells; `extra` is the card under test (the counter starts at the finished board). */
function board(extra: CardDef): { s: GameState; forest: string } {
  const defs = [WATCHER, GROWTH, ROCK, ...HAND];
  const s = scenario(['Forest', 'Mountain'], {
    p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Mountain', 'Mountain', 'Test Rock'], hand: HAND.map((d) => d.faces[0]!.name) },
    p2: { battlefield: ['Test Rock', 'Test Brute', 'Mountain'] },
    defs,
  });
  const forest = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Forest')!;
  // summoning sick, so the bot has no attack to cast after and casts in its first main phase
  const added = put(s, 'p1', 'battlefield', { name: extra.faces[0]!.name, since: 1 });
  if (extra === GROWTH) s.objects[added]!.attachedTo = forest;
  copies.n = 0;
  return { s, forest };
}

describe('a trigger on a mana ability that adds no mana (CR 605.1b)', () => {
  it('is not a triggered mana ability: reading the mana sources copies the game not once', () => {
    const { s } = board(WATCHER);
    expect(manaSources(s, 'p1').length).toBe(6);
    expect(copies.n).toBe(0);
  });

  it('the bot decides without copying the game for its mana', () => {
    const v = viewFor(board(WATCHER).s, 'p1');
    expect(chooseAction(v, v.pending!, 'seed').type).not.toBe('pass');
    expect(copies.n).toBeLessThan(5);
  });
});

describe('a real triggered mana ability (Wild Growth)', () => {
  it('is still read from a copy: the enchanted Forest makes two mana', () => {
    const { s, forest } = board(GROWTH);
    const src = manaSources(s, 'p1').find((x) => x.objectId === forest)!;
    expect(src.modes.map((m) => m.units.length)).toEqual([2]);
    expect(copies.n).toBeGreaterThan(0);
  });

  it('the bot makes those copies once for the whole decision, however many plays it scores', () => {
    const v = viewFor(board(GROWTH).s, 'p1');
    manaSources(v as unknown as GameState, 'p1');
    const oneReading = copies.n;
    const fresh = viewFor(board(GROWTH).s, 'p1');
    expect(chooseAction(fresh, fresh.pending!, 'seed').type).not.toBe('pass');
    // a few readings in all (the engine's own checks of what can be cast ask too), not one for every play the bot scores (thousands of copies here)
    expect(copies.n).toBeLessThan(oneReading * 25);
  });
});
